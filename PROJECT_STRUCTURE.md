# AP Inter Predictor — Full Stack Architecture

## Stack
- **Frontend**: Next.js 14 (App Router) + Tailwind CSS
- **Backend**: Firebase (Firestore + Cloud Functions)
- **Hosting**: Firebase Hosting
- **Agent**: Python + Playwright (triggered from Admin Panel via Cloud Function)

## Folder Structure
```
ap-predictor/
├── app/                        # Next.js App Router
│   ├── page.tsx                # Student prediction form
│   ├── leaderboard/page.tsx    # Public leaderboard
│   └── admin/
│       ├── page.tsx            # Admin login
│       └── dashboard/page.tsx  # Admin dashboard
├── components/
│   ├── PredictionForm.tsx
│   ├── Leaderboard.tsx
│   └── admin/
│       ├── AdminDashboard.tsx
│       ├── VerificationSettings.tsx
│       └── LeadsExport.tsx
├── lib/
│   ├── firebase.ts
│   └── types.ts
├── functions/                  # Firebase Cloud Functions
│   ├── index.ts                # submitPrediction, getLeaderboard, triggerVerification
│   └── agent/
│       └── verify.py           # Playwright verification agent
└── firestore.rules
```

## Firestore Collections
- `predictions/` — student entries
- `config/` — admin settings (deadline, verification date, contest status)
- `leaderboard/` — computed after verification

## Flow
1. Student fills form → `submitPrediction` Cloud Function
2. Function checks deadline, deduplicates Hall Ticket, saves to Firestore
3. Admin sets verification date in dashboard
4. On verification date → Admin triggers agent manually OR auto-trigger via Cloud Scheduler
5. Agent scrapes BIEAP portal, updates `predictions` with actual marks + error score
6. Admin reviews and publishes leaderboard
