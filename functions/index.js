const functions = require('firebase-functions');
const admin = require('firebase-admin');

admin.initializeApp();

exports.submitPrediction = functions.https.onCall(async (data, context) => {
  try {
    const db = admin.firestore();
    const { hallTicket, name, group, predictedScores, ...rest } = data;

    await db.collection('predictions').add({
      hallTicket,
      name,
      group,
      predictedScores,
      ...rest,
      submittedAt: admin.firestore.FieldValue.serverTimestamp(),
      verifiedStatus: 'PENDING'
    });

    return { success: true, message: 'Submission recorded' };
  } catch (error) {
    throw new functions.https.HttpsError('internal', error.message);
  }
});

exports.getLeaderboard = functions.https.onCall(async (data, context) => {
  try {
    const db = admin.firestore();
    const snapshot = await db.collection('predictions')
      .where('verifiedStatus', '==', 'VERIFIED')
      .orderBy('errorScore', 'asc')
      .limit(100)
      .get();

    const leaderboard = snapshot.docs.map((doc, idx) => ({
      rank: idx + 1,
      ...doc.data()
    }));

    return { published: true, leaderboard };
  } catch (error) {
    return { published: false, leaderboard: [] };
  }
});

exports.getContestConfig = functions.https.onCall(async (data, context) => {
  try {
    const db = admin.firestore();
    const doc = await db.collection('contestConfig').doc('main').get();

    if (doc.exists) {
      return doc.data();
    } else {
      // Default config if not found
      return {
        contestOpen: true,
        deadline: new Date(Date.now() + 86400000 * 7).toISOString(),
        verificationDate: new Date(Date.now() + 86400000 * 14).toISOString(),
        resultsPublished: false,
        rewardDescription: "Top 10 closest predictors win scholarships!",
        announcement: "Submit your predictions before results drop!"
      };
    }
  } catch (error) {
    throw new functions.https.HttpsError('internal', error.message);
  }
});