# AP Inter Predictor — Setup & Deployment Guide

## Prerequisites
- Node.js 20+
- Python 3.11+
- Firebase CLI: `npm install -g firebase-tools`
- GCP project created

---

## Step 1 — Firebase Project Setup

```bash
# Login and init
firebase login
firebase init

# Select: Firestore, Functions (TypeScript), Hosting
# Project: your-gcp-project-id
# Functions region: asia-south1 (Mumbai)
```

---

## Step 2 — Create Initial Firestore Config Document

In the Firebase Console → Firestore → Create document:

**Collection:** `config`
**Document ID:** `main`

```json
{
  "contestOpen": true,
  "deadline": "2026-04-16T10:00:00.000Z",
  "verificationDate": "2026-04-20T10:00:00.000Z",
  "resultsPublished": false,
  "rewardDescription": "Top 10 closest predictors win ₹500 Amazon Gift Cards!",
  "totalEntries": 0,
  "verifiedEntries": 0,
  "announcement": "🎯 Contest is LIVE! Predict your marks before results drop on April 16th.",
  "verificationStarted": false
}
```

---

## Step 3 — Add Your Admin User

1. Go to Firebase Console → Authentication → Add user (Email/Password)
2. Note the UID of the user you created
3. In Firestore → Create document:

**Collection:** `admins`
**Document ID:** `<YOUR_UID>`

```json
{ "email": "you@example.com", "role": "admin" }
```

---

## Step 4 — Environment Variables

Create `.env.local` in project root:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
```

---

## Step 5 — Deploy

```bash
# Install dependencies
npm install
cd functions && npm install && cd ..

# Build and deploy everything
npm run build
firebase deploy
```

Your app will be live at: `https://your-project.web.app`
Admin panel: `https://your-project.web.app/admin`

---

## Step 6 — Admin Panel Usage

1. Go to `/admin` → Login with your admin credentials
2. **Settings:**
   - Set the **Submission Deadline** to the morning of result day (April 16, 10:00 AM)
   - Set the **Verification Date** to 4 days later (April 20)
   - Set your **Reward Description**
   - Click **Save All Settings**
3. After results drop, come back on April 20 and click **"Queue All for Verification"**

---

## Step 7 — Running the Verification Agent (April 20)

```bash
# Install Python dependencies
cd functions/agent
pip install playwright firebase-admin python-dotenv pytesseract pillow
playwright install chromium

# Add your Firebase service account key
# Download from: Firebase Console → Project Settings → Service Accounts → Generate new private key
# Save as: functions/agent/serviceAccount.json

# Run the agent
python verify.py
```

The agent will:
1. Read all entries from `verification_queue` in Firestore
2. Scrape each Hall Ticket on the BIEAP portal (3 second delay between each)
3. Compute error scores
4. Update `predictions` collection with results
5. Log everything to `verification.log`

After it finishes, go back to Admin Panel → toggle **"Publish Results"** → **Save**.

---

## Step 8 — Export Leads

In Admin Panel → Export section:
- **All Leads** — every submission (name, phone, group, EAPCET status)
- **EAPCET Writers** — filtered to only those writing EAPCET (highest value)
- **Verified Only** — only AI-confirmed entries (most trustworthy)

Downloads as a CSV file.

---

## Firestore Indexes Required

Create in Firebase Console → Firestore → Indexes:

```
Collection: predictions
Fields: verifiedStatus ASC, errorScore ASC
```

---

## Cost Estimate (GCP Free Tier)

| Service | Free Tier | Expected Usage |
|---|---|---|
| Firestore reads | 50K/day | ~20K on peak day |
| Firestore writes | 20K/day | ~10K submissions |
| Cloud Functions calls | 2M/month | Well within limits |
| Firebase Hosting | 10GB | Static assets ~5MB |
| **Total Cost** | **$0** | For up to ~15K users |

---

## Checklist Before Launch

- [ ] Firestore config document created
- [ ] Admin user created in Firebase Auth + `admins` collection
- [ ] `.env.local` filled with correct Firebase keys
- [ ] Deadline set in Admin Panel
- [ ] Firestore rules deployed
- [ ] Tested form submission with a fake Hall Ticket
- [ ] Tested Admin Panel login
- [ ] BIEAP portal URL verified and updated in `verify.py` (line 40)
