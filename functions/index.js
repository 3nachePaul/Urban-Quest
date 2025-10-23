const functions = require('firebase-functions');
const admin = require('firebase-admin');
admin.initializeApp();

const db = admin.firestore();

exports.onQuestCompleted = functions.firestore
  .document('{collection}/{progressId}')
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();
    
    if (before.status !== 'completed' && after.status === 'completed') {
      try {
        const questDoc = await after.quest.get();
        const questData = questDoc.data();
        
        const dependent = await db.collection('Quest')
          .where('dependsOnQuest', '==', after.quest)
          .where('status', '==', 'published')
          .get();
        
        console.log(`Quest completed, found ${dependent.size} dependent quests`);
      } catch (error) {
        console.error('Error processing completion:', error);
      }
    }
  });

exports.getLeaderboard = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Must be logged in');
  }
  
  try {
    const teams = await db.collection('Team')
      .orderBy('score', 'desc')
      .limit(10)
      .get();
    
    const leaderboard = [];
    
    for (const doc of teams.docs) {
      const team = doc.data();
      
      const members = await db.collection('User')
        .where('team', '==', db.doc(`Team/${doc.id}`))
        .get();
      
      const completed = await db.collection('TeamQuestProgress')
        .where('team', '==', db.doc(`Team/${doc.id}`))
        .where('status', '==', 'completed')
        .get();
      
      leaderboard.push({
        id: doc.id,
        name: team.name,
        score: team.score || 0,
        memberCount: members.size,
        completedQuests: completed.size
      });
    }
    
    return { leaderboard };
  } catch (error) {
    console.error('Leaderboard error:', error);
    throw new functions.https.HttpsError('internal', error.message);
  }
});

exports.grantBonusHints = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Must be logged in');
  }
  
  const callerDoc = await db.doc(`User/${context.auth.uid}`).get();
  if (!callerDoc.exists || callerDoc.data().role !== 'admin') {
    throw new functions.https.HttpsError('permission-denied', 'Admin only');
  }
  
  const { teamId, amount } = data;
  
  if (!teamId || !amount) {
    throw new functions.https.HttpsError('invalid-argument', 'teamId and amount required');
  }
  
  try {
    await db.doc(`Team/${teamId}`).update({
      hintCount: admin.firestore.FieldValue.increment(amount)
    });
    
    return { success: true, message: `Granted ${amount} hints` };
  } catch (error) {
    console.error('Grant hints error:', error);
    throw new functions.https.HttpsError('internal', error.message);
  }
});

exports.adjustTeamScore = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Must be logged in');
  }
  
  const callerDoc = await db.doc(`User/${context.auth.uid}`).get();
  if (!callerDoc.exists || callerDoc.data().role !== 'admin') {
    throw new functions.https.HttpsError('permission-denied', 'Admin only');
  }
  
  const { teamId, amount, reason } = data;
  
  if (!teamId || amount === undefined) {
    throw new functions.https.HttpsError('invalid-argument', 'teamId and amount required');
  }
  
  try {
    await db.doc(`Team/${teamId}`).update({
      score: admin.firestore.FieldValue.increment(amount)
    });
    
    await db.collection('Message').add({
      content: `Score adjusted by ${amount > 0 ? '+' : ''}${amount}. Reason: ${reason || 'Admin adjustment'}`,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      sender: db.doc(`User/${context.auth.uid}`),
      team: db.doc(`Team/${teamId}`),
      isReadByAdmin: true,
      isReadByTeam: false
    });
    
    return { success: true, message: `Adjusted score by ${amount}` };
  } catch (error) {
    console.error('Adjust score error:', error);
    throw new functions.https.HttpsError('internal', error.message);
  }
});

exports.notifyTeam = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Must be logged in');
  }
  
  const callerDoc = await db.doc(`User/${context.auth.uid}`).get();
  if (!callerDoc.exists || callerDoc.data().role !== 'admin') {
    throw new functions.https.HttpsError('permission-denied', 'Admin only');
  }
  
  const { teamId, title, body } = data;
  
  if (!teamId || !title || !body) {
    throw new functions.https.HttpsError('invalid-argument', 'teamId, title, and body required');
  }
  
  try {
    await db.collection('Message').add({
      content: `**${title}**\n${body}`,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      sender: db.doc(`User/${context.auth.uid}`),
      team: db.doc(`Team/${teamId}`),
      isReadByAdmin: true,
      isReadByTeam: false
    });
    
    return { success: true, message: 'Notification sent' };
  } catch (error) {
    console.error('Notify error:', error);
    throw new functions.https.HttpsError('internal', error.message);
  }
});