# Supabase Setup

## 1. Environment variables

Update `.env.local` with:

```env
NEXT_PUBLIC_SUPABASE_URL=your-project-url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

Firebase auth is still kept for the admin login for now, so leave the Firebase env vars in place.

## 2. Create the tables

Open the Supabase SQL Editor and run:

`supabase/schema.sql`

That creates:

- `contest_config`
- `predictions`
- indexes for leaderboard and verification queue

## 3. Verify locally

Run:

```bash
npm run dev
```

Then test:

- `/api/setup`
- `/api/contest-config`
- student form submission
- admin export
- admin verification queue

## 4. Run the verification agent

```bash
cd functions/agent
pip install playwright python-dotenv
playwright install chromium
python verify.py
```

The agent now reads queued rows from Supabase and writes the verification result back into the same `predictions` table.

## 5. Security

`SUPABASE_SERVICE_ROLE_KEY` is server-only. Do not expose it in frontend code or commit it to a public repo.
