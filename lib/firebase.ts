// lib/firebase.ts
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const db = getFirestore(app);
export const auth = getAuth(app);
export const functions = getFunctions(app, 'asia-south1'); // Mumbai region

// API functions using Next.js API routes instead of Firebase Functions
const API_BASE = process.env.NODE_ENV === 'production'
  ? process.env.NEXT_PUBLIC_API_BASE || ''
  : '';

export const submitPredictionFn = async (data: any) => {
  try {
    const response = await fetch(`${API_BASE}/api/submit-prediction`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || 'Submission failed');
    }

    return { data: result };
  } catch (error) {
    console.error('Submit prediction error:', error);
    throw error;
  }
};

export const getLeaderboardFn = async () => {
  try {
    const response = await fetch(`${API_BASE}/api/leaderboard`);
    const result = await response.json();

    if (!response.ok) {
      throw new Error('Failed to fetch leaderboard');
    }

    return { data: result };
  } catch (error) {
    console.error('Get leaderboard error:', error);
    // Return empty leaderboard on error
    return {
      data: {
        published: false,
        leaderboard: [],
        totalEntries: 0
      }
    };
  }
};

export const getContestConfigFn = async () => {
  try {
    const response = await fetch(`${API_BASE}/api/contest-config`);
    const result = await response.json();

    if (!response.ok) {
      throw new Error('Failed to fetch contest config');
    }

    return { data: result };
  } catch (error) {
    console.error('Get contest config error:', error);
    // Return default config on error
    return {
      data: {
        contestOpen: true,
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        verificationDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
        resultsPublished: false,
        rewardDescription: "Top 10 closest predictors win scholarships!",
        announcement: "Submit your predictions before results drop!",
        totalEntries: 0
      }
    };
  }
};

export const updateContestConfigFn = async (data: any) => {
  try {
    const response = await fetch(`${API_BASE}/api/admin/update-config`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || 'Failed to update config');
    }

    return { data: result };
  } catch (error) {
    console.error('Update config error:', error);
    throw error;
  }
};

export const triggerVerificationFn = async () => {
  try {
    const response = await fetch(`${API_BASE}/api/admin/trigger-verification`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || 'Failed to trigger verification');
    }

    return { data: result };
  } catch (error) {
    console.error('Trigger verification error:', error);
    throw error;
  }
};

export const exportLeadsFn = async () => {
  try {
    const response = await fetch(`${API_BASE}/api/admin/export-leads`);

    if (!response.ok) {
      throw new Error('Failed to export leads');
    }

    // Return the blob for download
    const blob = await response.blob();
    return { data: { blob, filename: 'ap_predictor_leads.csv' } };
  } catch (error) {
    console.error('Export leads error:', error);
    throw error;
  }
};
