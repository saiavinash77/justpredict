#!/usr/bin/env python3
"""
AP Inter Predictor verification agent.

Reads queued rows from Supabase, scrapes the BIEAP portal, computes error scores,
and writes the verified results back to the same predictions table.

Requirements:
    pip install playwright python-dotenv
    playwright install chromium
"""

import asyncio
import json
import logging
import os
from datetime import datetime
from urllib import error as urlerror
from urllib import parse, request

from dotenv import load_dotenv
from playwright.async_api import Page, TimeoutError as PWTimeout, async_playwright

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(message)s',
    handlers=[
        logging.FileHandler('verification.log'),
        logging.StreamHandler(),
    ],
)
log = logging.getLogger(__name__)

SUPABASE_URL = os.getenv('NEXT_PUBLIC_SUPABASE_URL') or os.getenv('SUPABASE_URL')
SUPABASE_SERVICE_ROLE_KEY = os.getenv('SUPABASE_SERVICE_ROLE_KEY')

if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
    raise RuntimeError(
        'Missing NEXT_PUBLIC_SUPABASE_URL/SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY'
    )

SUPABASE_HEADERS = {
    'apikey': SUPABASE_SERVICE_ROLE_KEY,
    'Authorization': f'Bearer {SUPABASE_SERVICE_ROLE_KEY}',
    'Accept': 'application/json',
    'Content-Type': 'application/json',
    'Prefer': 'return=minimal',
}

GROUP_SUBJECT_MAP = {
    'MPC': {
        'subject1': 'MATHEMATICS - I(A)',
        'subject2': 'MATHEMATICS - I(B)',
        'subject3': 'PHYSICS',
        'subject4': 'CHEMISTRY',
        'subject5': 'ENGLISH',
    },
    'BiPC': {
        'subject1': 'BOTANY',
        'subject2': 'ZOOLOGY',
        'subject3': 'PHYSICS',
        'subject4': 'CHEMISTRY',
        'subject5': 'ENGLISH',
    },
    'CEC': {
        'subject1': 'COMMERCE',
        'subject2': 'ECONOMICS',
        'subject3': 'CIVICS',
        'subject4': 'ENGLISH',
        'subject5': 'TELUGU',
    },
    'HEC': {
        'subject1': 'HISTORY',
        'subject2': 'ECONOMICS',
        'subject3': 'CIVICS',
        'subject4': 'ENGLISH',
        'subject5': 'TELUGU',
    },
}

BIEAP_URL = 'https://resultsbie.ap.gov.in'


def supabase_request(
    method: str,
    table: str,
    query: dict | None = None,
    body: dict | list | None = None,
):
    url = f"{SUPABASE_URL.rstrip('/')}/rest/v1/{table}"
    if query:
        url = f"{url}?{parse.urlencode(query, doseq=True)}"

    payload = None if body is None else json.dumps(body).encode('utf-8')
    req = request.Request(url, data=payload, headers=SUPABASE_HEADERS, method=method)

    try:
        with request.urlopen(req, timeout=30) as response:
            raw = response.read().decode('utf-8')
            if not raw:
                return None
            return json.loads(raw)
    except urlerror.HTTPError as exc:
        details = exc.read().decode('utf-8', errors='ignore')
        raise RuntimeError(f'Supabase {method} {table} failed: {exc.code} {details}') from exc


async def solve_captcha_ocr(page: Page) -> str:
    try:
        import io

        import pytesseract
        from PIL import Image

        captcha_el = await page.query_selector('img#captchaImg, img[id*="captcha"]')
        if not captcha_el:
            log.warning('No captcha image found, returning empty string')
            return ''

        img_bytes = await captcha_el.screenshot()
        img = Image.open(io.BytesIO(img_bytes))
        img = img.convert('L')
        img = img.point(lambda x: 0 if x < 140 else 255)

        text = pytesseract.image_to_string(
            img,
            config='--psm 8 -c tessedit_char_whitelist=ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
        ).strip()

        log.info("Captcha solved: '%s'", text)
        return text
    except ImportError:
        log.error('pytesseract or pillow is not installed')
        return ''


async def scrape_result(page: Page, hall_ticket: str, group: str) -> dict | None:
    try:
        await page.goto(BIEAP_URL, timeout=30000)
        await page.wait_for_load_state('networkidle', timeout=20000)

        await page.fill(
            'input[name="htno"], input[id*="hallticket"], input[placeholder*="Hall Ticket"]',
            hall_ticket,
        )

        for attempt in range(3):
            captcha_text = await solve_captcha_ocr(page)
            await page.fill('input[name="captcha"], input[id*="captcha"]', captcha_text)
            await page.click('button[type="submit"], input[type="submit"]')
            await asyncio.sleep(2)

            error_el = await page.query_selector('.error, #error, [class*="error"]')
            if error_el:
                error_text = await error_el.inner_text()
                if 'captcha' in error_text.lower():
                    log.warning('[%s] Wrong captcha attempt %s, retrying...', hall_ticket, attempt + 1)
                    await page.reload()
                    continue
                if 'not found' in error_text.lower() or 'invalid' in error_text.lower():
                    log.warning('[%s] Hall ticket not found on portal', hall_ticket)
                    return None
            break

        await page.wait_for_selector('table, .marks-table, #resultsTable', timeout=15000)

        rows = await page.query_selector_all('tr')
        subject_map = GROUP_SUBJECT_MAP.get(group, GROUP_SUBJECT_MAP['MPC'])
        actual_scores = {}

        for row in rows:
            cells = await row.query_selector_all('td')
            if len(cells) < 2:
                continue

            subject_name = (await cells[0].inner_text()).strip().upper()
            marks_text = (await cells[-1].inner_text()).strip()

            for key, label in subject_map.items():
                if label.upper() in subject_name or subject_name in label.upper():
                    try:
                        actual_scores[key] = int(marks_text.split('/')[0].strip())
                    except (ValueError, IndexError):
                        log.warning(
                            "[%s] Could not parse marks for %s: '%s'",
                            hall_ticket,
                            subject_name,
                            marks_text,
                        )

        if len(actual_scores) < 4:
            log.warning(
                '[%s] Only got %s subjects, page structure may have changed',
                hall_ticket,
                len(actual_scores),
            )
            return None

        log.info('[%s] Scraped: %s', hall_ticket, actual_scores)
        return actual_scores
    except PWTimeout:
        log.error('[%s] Timeout scraping result', hall_ticket)
        return None
    except Exception as exc:
        log.error('[%s] Error: %s', hall_ticket, exc)
        return None


def compute_error_score(predicted: dict, actual: dict) -> int:
    total_error = 0
    matched_subjects = 0

    for key in predicted:
        if key in actual:
            total_error += abs(int(predicted[key]) - int(actual[key]))
            matched_subjects += 1

    return total_error if matched_subjects > 0 else 9999


def update_prediction(doc_id: str, payload: dict):
    supabase_request('PATCH', 'predictions', {'id': f'eq.{doc_id}'}, payload)


async def run_verification():
    log.info('=' * 60)
    log.info('AP Inter Predictor verification agent starting')
    log.info('Time: %s', datetime.now().isoformat())
    log.info('=' * 60)

    queue = supabase_request(
        'GET',
        'predictions',
        {
            'select': 'id,hall_ticket,student_group,predicted_scores',
            'verified_status': 'eq.PENDING',
            'verification_queued_at': 'not.is.null',
            'order': 'verification_queued_at.asc',
        },
    ) or []

    log.info('Queue loaded: %s entries to verify', len(queue))

    if not queue:
        log.info('Queue is empty. Nothing to verify.')
        return

    verified = 0
    failed = 0
    invalid = 0

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(
            headless=True,
            args=['--no-sandbox', '--disable-setuid-sandbox'],
        )

        for index, entry in enumerate(queue):
            hall_ticket = entry['hall_ticket']
            group = entry.get('student_group', 'MPC')
            predicted_scores = entry['predicted_scores']
            doc_id = entry['id']

            log.info('[%s/%s] Verifying %s (%s)...', index + 1, len(queue), hall_ticket, group)

            if index > 0 and index % 10 == 0:
                log.info('Pausing 30s to avoid rate limiting...')
                await asyncio.sleep(30)
            else:
                await asyncio.sleep(3)

            context = await browser.new_context(
                user_agent=(
                    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
                    'AppleWebKit/537.36 (KHTML, like Gecko) '
                    'Chrome/124.0.0.0 Safari/537.36'
                )
            )
            page = await context.new_page()

            actual_scores = await scrape_result(page, hall_ticket, group)
            await context.close()

            timestamp = datetime.utcnow().isoformat() + 'Z'

            if actual_scores is None:
                update_prediction(
                    doc_id,
                    {
                        'verified_status': 'FAILED',
                        'verified_at': timestamp,
                        'verification_queued_at': None,
                    },
                )
                failed += 1
                continue

            if len(actual_scores) == 0:
                update_prediction(
                    doc_id,
                    {
                        'verified_status': 'INVALID',
                        'verified_at': timestamp,
                        'verification_queued_at': None,
                    },
                )
                invalid += 1
                continue

            error_score = compute_error_score(predicted_scores, actual_scores)

            update_prediction(
                doc_id,
                {
                    'actual_scores': actual_scores,
                    'error_score': error_score,
                    'verified_status': 'VERIFIED',
                    'verified_at': timestamp,
                    'verification_queued_at': None,
                },
            )

            verified += 1
            log.info('[%s] Error score: %s', hall_ticket, error_score)

        await browser.close()

    log.info('=' * 60)
    log.info('Verification complete')
    log.info('Verified: %s', verified)
    log.info('Failed: %s', failed)
    log.info('Invalid: %s', invalid)
    log.info('=' * 60)


if __name__ == '__main__':
    asyncio.run(run_verification())
