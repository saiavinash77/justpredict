// functions/index.ts
import * as functions from 'firebase-functions/v2';
import * as admin from 'firebase-admin';

admin.initializeApp();
const db = admin.firestore();

// ─── SUBJECT LABELS PER GROUP ─────────────────────────────────────────────────
const GROUP_SUBJECTS: Record<string, string[]> = {
  MPC:  ['Mathematics-IA', 'Mathematics-IB', 'Physics', 'Chemistry', 'English'],
  BiPC: ['Botany', 'Zoology', 'Physics', 'Chemistry', 'English'],
  MEC:  ['Mathematics', 'Economics', 'Commerce', 'English', 'Telugu'],
  CEC:  ['Civics', 'Economics', 'Commerce', 'English', 'Telugu'],
};

// ─── SUBMIT PREDICTION ────────────────────────────────────────────────────────
export const submitPrediction = functions.https.onCall(
  { region: 'asia-south1' },
  async (request) => {
    const data = request.data;

    // 1. Load contest config
    const configDoc = await db.collection('config').doc('main').get();
    const config = configDoc.data();

    if (!config?.contestOpen) {
      throw new functions.https.HttpsError('failed-precondition', 'Contest is closed.');
    }

    const now = new Date();
    const deadline = new Date(config.deadline);
    if (now > deadline) {
      // Auto-close the contest
      await db.collection('config').doc('main').update({ contestOpen: false });
      throw new functions.https.HttpsError('failed-precondition', 'Submission deadline has passed.');
    }

    // 2. Validate Hall Ticket format (AP Inter: 10-digit numeric)
    const hallTicketRegex = /^\d{10}$/;
    if (!hallTicketRegex.test(data.hallTicket)) {
      throw new functions.https.HttpsError('invalid-argument', 'Invalid Hall Ticket format.');
    }

    // 3. Check for duplicates
    const existing = await db.collection('predictions')
      .where('hallTicket', '==', data.hallTicket)
      .limit(1)
      .get();

    if (!existing.empty) {
      throw new functions.https.HttpsError('already-exists', 'This Hall Ticket has already been registered.');
    }

    // 4. Validate phone number (Indian: 10 digits)
    const phoneRegex = /^[6-9]\d{9}$/;
    if (!phoneRegex.test(data.parentPhone)) {
      throw new functions.https.HttpsError('invalid-argument', 'Invalid phone number.');
    }

    // 5. Validate scores are within range
    const scores = data.predictedScores;
    for (const [subject, score] of Object.entries(scores)) {
      const s = Number(score);
      if (isNaN(s) || s < 0 || s > 100) {
        throw new functions.https.HttpsError('invalid-argument', `Invalid score for ${subject}`);
      }
    }

    // 6. Save to Firestore
    const predictionRef = db.collection('predictions').doc();
    await predictionRef.set({
      id: predictionRef.id,
      name: data.name.trim(),
      hallTicket: data.hallTicket,
      parentPhone: data.parentPhone,
      group: data.group,
      writingEamcet: data.writingEamcet,
      eamcetEstimatedScore: data.eamcetEstimatedScore || null,
      predictedScores: scores,
      actualScores: null,
      errorScore: null,
      verifiedStatus: 'PENDING',
      rank: null,
      isWinner: false,
      submittedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // 7. Update total entries count
    await db.collection('config').doc('main').update({
      totalEntries: admin.firestore.FieldValue.increment(1),
    });

    return { success: true, id: predictionRef.id };
  }
);

// ─── GET LEADERBOARD (public) ─────────────────────────────────────────────────
export const getLeaderboard = functions.https.onCall(
  { region: 'asia-south1' },
  async () => {
    const configDoc = await db.collection('config').doc('main').get();
    const config = configDoc.data();

    if (!config?.resultsPublished) {
      return { published: false, message: config?.announcement || 'Verification in progress...' };
    }

    const snapshot = await db.collection('predictions')
      .where('verifiedStatus', '==', 'VERIFIED')
      .orderBy('errorScore', 'asc')
      .limit(100)
      .get();

    const leaderboard = snapshot.docs.map((doc) => {
      const d = doc.data();
      return {
        rank: d.rank,
        name: d.name,
        group: d.group,
        errorScore: d.errorScore,
        isWinner: d.isWinner,
        // Mask last 6 digits of hall ticket for privacy
        hallTicket: d.hallTicket.slice(0, 4) + '******',
      };
    });

    return { published: true, leaderboard, totalEntries: config.totalEntries };
  }
);

// ─── GET CONTEST CONFIG (public) ─────────────────────────────────────────────
export const getContestConfig = functions.https.onCall(
  { region: 'asia-south1' },
  async () => {
    const configDoc = await db.collection('config').doc('main').get();
    const config = configDoc.data();
    if (!config) throw new functions.https.HttpsError('not-found', 'Config not found');

    // Return only public fields
    return {
      contestOpen: config.contestOpen,
      deadline: config.deadline,
      resultsPublished: config.resultsPublished,
      rewardDescription: config.rewardDescription,
      totalEntries: config.totalEntries,
      announcement: config.announcement,
    };
  }
);

// ─── UPDATE CONTEST CONFIG (admin) ───────────────────────────────────────────
export const updateContestConfig = functions.https.onCall(
  { region: 'asia-south1' },
  async (request) => {
    // Must be authenticated admin
    if (!request.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'Must be logged in.');
    }

    const adminDoc = await db.collection('admins').doc(request.auth.uid).get();
    if (!adminDoc.exists) {
      throw new functions.https.HttpsError('permission-denied', 'Not an admin.');
    }

    const allowedFields = [
      'contestOpen', 'deadline', 'verificationDate',
      'resultsPublished', 'rewardDescription', 'announcement'
    ];

    const updates: Record<string, unknown> = {};
    for (const field of allowedFields) {
      if (request.data[field] !== undefined) {
        updates[field] = request.data[field];
      }
    }

    await db.collection('config').doc('main').update(updates);
    return { success: true };
  }
);

// ─── TRIGGER VERIFICATION (admin) ─────────────────────────────────────────────
// This publishes a Pub/Sub message that kicks off the Python agent on Cloud Run
export const triggerVerification = functions.https.onCall(
  { region: 'asia-south1' },
  async (request) => {
    if (!request.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'Must be logged in.');
    }

    const adminDoc = await db.collection('admins').doc(request.auth.uid).get();
    if (!adminDoc.exists) {
      throw new functions.https.HttpsError('permission-denied', 'Not an admin.');
    }

    // Fetch all PENDING predictions
    const snapshot = await db.collection('predictions')
      .where('verifiedStatus', '==', 'PENDING')
      .get();

    const hallTickets = snapshot.docs.map(doc => ({
      id: doc.id,
      hallTicket: doc.data().hallTicket,
      predictedScores: doc.data().predictedScores,
      group: doc.data().group,
    }));

    // Save to a "verification_queue" collection for the agent to pick up
    const batch = db.batch();
    for (const entry of hallTickets) {
      const ref = db.collection('verification_queue').doc(entry.id);
      batch.set(ref, { ...entry, queuedAt: admin.firestore.FieldValue.serverTimestamp() });
    }
    await batch.commit();

    // Update config to mark verification started
    await db.collection('config').doc('main').update({
      verificationStarted: true,
      verificationStartedAt: admin.firestore.FieldValue.serverTimestamp(),
      announcement: 'AI Verification is in progress. Results will be published shortly!',
    });

    return { success: true, queued: hallTickets.length };
  }
);

// ─── PUBLISH RESULTS (admin) ──────────────────────────────────────────────────
// Call this after verification agent completes to rank and publish
export const publishResults = functions.https.onCall(
  { region: 'asia-south1' },
  async (request) => {
    if (!request.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'Must be logged in.');
    }

    const adminDoc = await db.collection('admins').doc(request.auth.uid).get();
    if (!adminDoc.exists) {
      throw new functions.https.HttpsError('permission-denied', 'Not an admin.');
    }

    // Get all verified predictions, sort by error score
    const snapshot = await db.collection('predictions')
      .where('verifiedStatus', '==', 'VERIFIED')
      .orderBy('errorScore', 'asc')
      .get();

    const batch = db.batch();
    snapshot.docs.forEach((doc, index) => {
      const rank = index + 1;
      batch.update(doc.ref, {
        rank,
        isWinner: rank <= 10, // Top 10 are winners
      });
    });
    await batch.commit();

    // Update verified count and publish
    await db.collection('config').doc('main').update({
      resultsPublished: true,
      verifiedEntries: snapshot.size,
      announcement: `Results are live! ${snapshot.size} predictions verified. Check your rank below!`,
    });

    return { success: true, totalVerified: snapshot.size };
  }
);

// ─── EXPORT LEADS (admin) ─────────────────────────────────────────────────────
export const exportLeads = functions.https.onCall(
  { region: 'asia-south1' },
  async (request) => {
    if (!request.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'Must be logged in.');
    }

    const adminDoc = await db.collection('admins').doc(request.auth.uid).get();
    if (!adminDoc.exists) {
      throw new functions.https.HttpsError('permission-denied', 'Not an admin.');
    }

    const { filter } = request.data; // 'all' | 'eamcet' | 'verified'

    let query: admin.firestore.Query = db.collection('predictions');
    if (filter === 'eamcet') query = query.where('writingEamcet', '==', true);
    if (filter === 'verified') query = query.where('verifiedStatus', '==', 'VERIFIED');

    const snapshot = await query.get();

    const leads = snapshot.docs.map(doc => {
      const d = doc.data();
      return {
        name: d.name,
        hallTicket: d.hallTicket,
        parentPhone: d.parentPhone,
        group: d.group,
        writingEamcet: d.writingEamcet,
        eamcetEstimatedScore: d.eamcetEstimatedScore,
        verifiedStatus: d.verifiedStatus,
        errorScore: d.errorScore,
        rank: d.rank,
        submittedAt: d.submittedAt?.toDate?.()?.toISOString(),
      };
    });

    return { leads, total: leads.length };
  }
);
