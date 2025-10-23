let db, storage, currentUser, currentUserData, currentTeam;
let adminSelectedTeam = null;
let unsubscribers = [];
let questsData = new Map();
let teamQuestsData = new Map();

document.addEventListener("DOMContentLoaded", () => {
  const app = firebase.app();
  db = firebase.firestore();
  storage = firebase.storage();

  firebase.auth().getRedirectResult()
    .then(result => {
      if (result.user) console.log("Signed in via redirect");
    })
    .catch(error => {
      if (error.code !== 'auth/popup-closed-by-user') {
        console.error("Redirect error:", error);
      }
    });

  firebase.auth().onAuthStateChanged(user => {
    if (user) {
      handleUserLogin(user);
    } else {
      showLoginScreen();
    }
  });
});

function googleLogin() {
  const provider = new firebase.auth.GoogleAuthProvider();
  
  firebase.auth().signInWithPopup(provider)
    .then(result => console.log("User signed in"))
    .catch(error => {
      if (error.code === 'auth/popup-blocked' || 
          error.code === 'auth/cancelled-popup-request' ||
          error.code === 'auth/popup-closed-by-user') {
        firebase.auth().signInWithRedirect(provider);
      } else {
        alert("Sign in error: " + error.message);
      }
    });
}

function logout() {
  unsubscribers.forEach(unsub => unsub());
  unsubscribers = [];
  
  firebase.auth().signOut()
    .then(() => console.log("Signed out"))
    .catch(error => console.error("Sign out error:", error));
}

async function handleUserLogin(user) {
  try {
    const userDoc = await db.collection('User').doc(user.uid).get();
    
    if (!userDoc.exists) {
      await db.collection('User').doc(user.uid).set({
        displayName: user.displayName,
        email: user.email,
        role: 'student',
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        photoUrl: user.photoURL,
        team: null
      });
    }
    
    const userData = (await db.collection('User').doc(user.uid).get()).data();
    currentUser = user;
    currentUserData = { id: user.uid, ...userData };
    
    if (userData.team) {
      const teamDoc = await db.collection('Team').doc(userData.team.id).get();
      if (teamDoc.exists) {
        currentTeam = { id: teamDoc.id, ...teamDoc.data() };
      }
    }
    
    showApp();
  } catch (error) {
    console.error("Login error:", error);
    alert("Error loading data: " + error.message);
  }
}

function showLoginScreen() {
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('appContainer').classList.remove('active');
}

function showApp() {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('appContainer').classList.add('active');
  
  document.getElementById('userAvatar').src = currentUser.photoURL || 'https://via.placeholder.com/40';
  document.getElementById('userName').textContent = currentUser.displayName;
  
  if (currentTeam) {
    document.getElementById('teamInfoContainer').classList.remove('hidden');
    document.getElementById('teamName').textContent = currentTeam.name;
    document.getElementById('teamScore').textContent = `${currentTeam.score || 0} pts`;
    document.getElementById('teamHints').textContent = `${currentTeam.hintCount || 0} hints`;
    
    document.getElementById('teamQuestsTabBtn').classList.remove('hidden');
    document.getElementById('chatTabBtn').classList.remove('hidden');
    document.getElementById('teamManagementSection').classList.add('hidden');
  } else if (currentUserData.role !== 'admin') {
    document.getElementById('teamManagementSection').classList.remove('hidden');
  }
  
  if (currentUserData.role === 'admin') {
    const navTabs = document.querySelector('.nav-tabs');
    if (!document.getElementById('adminTabBtn')) {
      const adminBtn = document.createElement('button');
      adminBtn.id = 'adminTabBtn';
      adminBtn.className = 'nav-tab';
      adminBtn.textContent = 'Admin';
      adminBtn.onclick = () => switchTab('admin');
      navTabs.appendChild(adminBtn);
    }
  }
  
  loadAnnouncements();
  loadGeneralQuests();
  
  if (currentTeam) {
    loadTeamQuests();
    loadMessages();
  }
  
  if (currentUserData.role === 'admin') {
    loadAdminData();
    loadQuestBank();
    loadPublishedQuests();
  }
  
  switchTab('general');
}

function switchTab(tabName) {
  if (tabName === 'admin' && currentUserData.role !== 'admin') {
    alert('Access denied');
    return;
  }
  
  document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.classList.remove('active');
    const txt = tab.textContent.toLowerCase();
    if ((tabName === 'general' && txt.includes('general')) ||
        (tabName === 'team' && txt.includes('team quests')) ||
        (tabName === 'chat' && txt.includes('chat')) ||
        (tabName === 'admin' && txt.includes('admin'))) {
      tab.classList.add('active');
    }
  });
  
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.getElementById(tabName + 'Tab').classList.add('active');
}

function switchAdminTab(tabName) {
  document.querySelectorAll('.admin-subtab').forEach(tab => {
    tab.classList.remove('active');
    const txt = tab.textContent.toLowerCase();
    if ((tabName === 'overview' && txt.includes('overview')) ||
        (tabName === 'questBank' && txt.includes('quest bank')) ||
        (tabName === 'published' && txt.includes('published')) ||
        (tabName === 'teams' && txt.includes('teams')) ||
        (tabName === 'submissions' && txt.includes('submissions'))) {
      tab.classList.add('active');
    }
  });
  
  document.querySelectorAll('.admin-subtab-content').forEach(c => c.classList.remove('active'));
  const id = `admin${tabName.charAt(0).toUpperCase() + tabName.slice(1)}Tab`;
  const target = document.getElementById(id);
  if (target) target.classList.add('active');
}

function loadAnnouncements() {
  const unsub = db.collection('Announcement')
    .orderBy('createdAt', 'desc')
    .onSnapshot(snapshot => {
      const container = document.getElementById('announcementsList');
      
      if (snapshot.empty) {
        container.innerHTML = '<div class="empty-state"><div class="empty-state-icon"></div><div class="empty-state-text">No announcements yet</div></div>';
        return;
      }
      
      container.innerHTML = '';
      snapshot.forEach(doc => {
        const announcement = doc.data();
        container.appendChild(createAnnouncementCard(announcement));
      });
    });
  
  unsubscribers.push(unsub);
}

function createAnnouncementCard(announcement) {
  const card = document.createElement('div');
  card.className = 'card announcement-card';
  
  const time = announcement.createdAt ? new Date(announcement.createdAt.toDate()).toLocaleString() : 'Just now';
  
  card.innerHTML = `
    <div class="announcement-header">
      <h3 class="announcement-title">${escapeHtml(announcement.title)}</h3>
      <span class="announcement-time">${time}</span>
    </div>
    <div class="announcement-content">${escapeHtml(announcement.content)}</div>
  `;
  
  return card;
}

let debounceTimer;
function loadGeneralQuests() {
  questsData.clear();
  
  const questUnsub = db.collection('Quest')
    .where('isGeneral', '==', true)
    .where('status', '==', 'published')
    .orderBy('createdAt', 'desc')
    .onSnapshot(snapshot => {
      snapshot.docChanges().forEach(change => {
        const data = { id: change.doc.id, ...change.doc.data() };
        if (change.type === 'removed') {
          questsData.delete(change.doc.id);
        } else {
          questsData.set(change.doc.id, data);
        }
      });
      
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => renderGeneralQuests(questsData), 100);
    });
  
  unsubscribers.push(questUnsub);
  
  const progressUnsub = db.collection('UserQuestProgress')
    .where('userId', '==', currentUser.uid)
    .onSnapshot(() => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => renderGeneralQuests(questsData), 100);
    });
  
  unsubscribers.push(progressUnsub);
}

async function renderGeneralQuests(data) {
  const container = document.getElementById('generalQuestsList');
  
  if (data.size === 0) {
    container.innerHTML = '<div class="empty-state"><div class="empty-state-icon"></div><div class="empty-state-text">No quests available</div></div>';
    return;
  }
  
  container.innerHTML = '';
  
  for (const [questId, quest] of data) {
    const card = await createQuestCard(quest, 'general');
    container.appendChild(card);
  }
}

function loadTeamQuests() {
  if (!currentTeam && currentUserData.role !== 'admin') return;
  
  if (currentUserData.role === 'admin' && !currentTeam) {
    document.getElementById('teamQuestsList').innerHTML = '<div class="empty-state"><div class="empty-state-icon"></div><div class="empty-state-text">Select a team to view their quests</div></div>';
    return;
  }
  
  teamQuestsData.clear();
  const teamRef = db.doc(`Team/${currentTeam.id}`);
  
  const questUnsub = db.collection('Quest')
    .where('team', '==', teamRef)
    .where('status', '==', 'published')
    .orderBy('createdAt', 'desc')
    .onSnapshot(snapshot => {
      snapshot.docChanges().forEach(change => {
        const data = { id: change.doc.id, ...change.doc.data() };
        if (change.type === 'removed') {
          teamQuestsData.delete(change.doc.id);
        } else {
          teamQuestsData.set(change.doc.id, data);
        }
      });
      
      renderTeamQuests(teamQuestsData);
    });
  
  unsubscribers.push(questUnsub);
  
  const progressUnsub = db.collection('TeamQuestProgress')
    .where('team', '==', teamRef)
    .onSnapshot(() => renderTeamQuests(teamQuestsData));
  
  unsubscribers.push(progressUnsub);
}

async function renderTeamQuests(data) {
  const container = document.getElementById('teamQuestsList');
  
  if (data.size === 0) {
    container.innerHTML = '<div class="empty-state"><div class="empty-state-icon"></div><div class="empty-state-text">No team quests yet</div></div>';
    return;
  }
  
  container.innerHTML = '';
  
  for (const [questId, quest] of data) {
    const card = await createQuestCard(quest, 'team');
    container.appendChild(card);
  }
}

async function createQuestCard(quest, category) {
  const card = document.createElement('div');
  card.className = 'card quest-card';
  
  const isGeneralQuest = category === 'general';
  let progress = null;
  let isLocked = false;
  
  if (quest.dependsOnQuest) {
    const collection = isGeneralQuest ? 'UserQuestProgress' : 'TeamQuestProgress';
    const field = isGeneralQuest ? 'userId' : 'team';
    const value = isGeneralQuest ? currentUser.uid : db.doc(`Team/${currentTeam.id}`);
    
    const depSnapshot = await db.collection(collection)
      .where(field, '==', value)
      .where('quest', '==', quest.dependsOnQuest)
      .where('status', '==', 'completed')
      .get();
    
    isLocked = depSnapshot.empty;
  }
  
  if (!isLocked) {
    if (isGeneralQuest) {
      const progressSnap = await db.collection('UserQuestProgress')
        .where('userId', '==', currentUser.uid)
        .where('quest', '==', db.doc(`Quest/${quest.id}`))
        .get();
      
      if (!progressSnap.empty) {
        progress = { id: progressSnap.docs[0].id, ...progressSnap.docs[0].data() };
      }
    } else if (currentTeam) {
      const progressSnap = await db.collection('TeamQuestProgress')
        .where('team', '==', db.doc(`Team/${currentTeam.id}`))
        .where('quest', '==', db.doc(`Quest/${quest.id}`))
        .get();
      
      if (!progressSnap.empty) {
        progress = { id: progressSnap.docs[0].id, ...progressSnap.docs[0].data() };
      }
    }
  }
  
  const typeBadge = quest.type === 'word' ? 'Word' : 'Media';
  const scopeBadge = isGeneralQuest ? 'General' : 'Team';
  
  let content = `
    <div class="card-header">
      <h3 class="card-title">${escapeHtml(quest.title)}</h3>
      <div style="display: flex; gap: 8px;">
        <span class="card-badge badge-${quest.type}">${typeBadge}</span>
        <span class="card-badge badge-${isGeneralQuest ? 'general' : 'team'}">${scopeBadge}</span>
      </div>
    </div>
    <p class="quest-description">${escapeHtml(quest.description)}</p>
    <div class="quest-meta">
      <span class="quest-status">${quest.points || 10} points</span>
    </div>
  `;
  
  if (progress && progress.status === 'completed') {
    content += `
      <div class="feedback-box success">
        Quest completed! <strong>+${progress.pointsAwarded || quest.points || 10} points</strong>
      </div>
    `;
    if (progress.submittedAnswer) {
      content += `<p class="mt-2"><strong>Your answer:</strong> ${escapeHtml(progress.submittedAnswer)}</p>`;
    }
    if (progress.adminFeedback) {
      content += `<p class="mt-2"><strong>Feedback:</strong> ${escapeHtml(progress.adminFeedback)}</p>`;
    }
  } else if (isLocked) {
    content += `<div class="feedback-box error">Complete the required quest first</div>`;
  } else if (!isGeneralQuest && !currentTeam) {
    content += `<div class="feedback-box error">Join a team to participate</div>`;
  } else {
    if (!progress || progress.status === 'rejected') {
      content += createSubmissionForm(quest, progress, isGeneralQuest);
      
      if (progress && progress.status === 'rejected' && progress.adminFeedback) {
        content += `<div class="feedback-box error"><strong>Rejected:</strong> ${escapeHtml(progress.adminFeedback)}</div>`;
      }
    } else if (progress.status === 'pending') {
      content += `<div class="feedback-box">⏳ Submission pending review...</div>`;
      if (progress.submittedAnswer) {
        content += `<p class="mt-2"><strong>Your answer:</strong> ${escapeHtml(progress.submittedAnswer)}</p>`;
      }
      if (progress.mediaUrl) {
        content += `<p class="mt-2"><strong>File:</strong> <a href="${progress.mediaUrl}" target="_blank">View upload</a></p>`;
      }
    }
  }
  
  card.innerHTML = content;
  return card;
}

function createSubmissionForm(quest, existingProgress, isGeneral = false) {
  const qid = quest.id;
  const pid = existingProgress ? existingProgress.id : null;
  
  let form = '<div class="submission-form">';
  
  if (quest.hint && !isGeneral && currentTeam && currentTeam.hintCount > 0) {
    form += `
      <button class="btn btn-secondary mb-2" onclick="useHint('${qid}')">
        Use Hint (${currentTeam.hintCount} available)
      </button>
    `;
  }
  
  form += `<form onsubmit="submitQuest(event, '${qid}', '${quest.type}', ${pid ? "'" + pid + "'" : 'null'}, ${isGeneral})">`;
  
  if (quest.type === 'word') {
    form += `
      <div class="form-group">
        <label class="form-label">Your Answer</label>
        <input type="text" class="form-input" name="answer" required>
      </div>
    `;
  } else if (quest.type === 'media') {
    form += `
      <div class="form-group">
        <label class="form-label">Upload Photo/Video</label>
        <div class="file-input-wrapper">
          <input type="file" id="file-${qid}" name="media" accept="image/*,video/*" required onchange="updateFileName('${qid}')">
          <label for="file-${qid}" class="file-input-label">📎 Choose file...</label>
        </div>
        <div id="filename-${qid}" class="file-preview"></div>
      </div>
      <div class="form-group">
        <label class="form-label">Description (optional)</label>
        <textarea class="form-textarea" name="description" rows="3"></textarea>
      </div>
    `;
  }
  
  form += `
      <div class="quest-actions">
        <button type="submit" class="btn btn-primary">Submit</button>
      </div>
    </form>
  </div>`;
  
  return form;
}

function updateFileName(qid) {
  const input = document.getElementById(`file-${qid}`);
  const preview = document.getElementById(`filename-${qid}`);
  if (input.files.length > 0) {
    preview.textContent = `Selected: ${input.files[0].name}`;
  }
}

async function submitQuest(event, questId, type, progressId, isGeneral) {
  event.preventDefault();
  const form = event.target;
  const formData = new FormData(form);
  
  try {
    const questRef = db.doc(`Quest/${questId}`);
    const questDoc = await questRef.get();
    const questData = questDoc.data();
    
    let submissionData = {
      quest: questRef,
      submittedAt: firebase.firestore.FieldValue.serverTimestamp(),
      status: 'pending'
    };
    
    if (isGeneral) {
      submissionData.userId = currentUser.uid;
    } else {
      submissionData.team = db.doc(`Team/${currentTeam.id}`);
    }
    
    if (type === 'word') {
      const answer = formData.get('answer').trim();
      submissionData.submittedAnswer = answer;
      
      if (questData.autoApprove && questData.answer) {
        if (answer.toLowerCase() === questData.answer.toLowerCase()) {
          submissionData.status = 'completed';
          submissionData.pointsAwarded = questData.points || 10;
          submissionData.adminFeedback = 'Correct answer!';
          
          if (!isGeneral && currentTeam) {
            await db.doc(`Team/${currentTeam.id}`).update({
              score: firebase.firestore.FieldValue.increment(submissionData.pointsAwarded)
            });
          }
        } else {
          submissionData.status = 'rejected';
          submissionData.adminFeedback = 'Incorrect answer. Try again!';
        }
      }
    } else if (type === 'media') {
      const file = formData.get('media');
      const desc = formData.get('description');
      
      if (!file) {
        alert('Please select a file');
        return;
      }
      
      const filename = `${Date.now()}_${file.name}`;
      const storageRef = storage.ref(`quest-submissions/${filename}`);
      await storageRef.put(file);
      const url = await storageRef.getDownloadURL();
      
      submissionData.mediaUrl = url;
      if (desc) submissionData.submissionDescription = desc;
      
      if (questData.autoApprove) {
        submissionData.status = 'completed';
        submissionData.pointsAwarded = questData.points || 10;
        submissionData.adminFeedback = 'Automatically approved';
        
        if (!isGeneral && currentTeam) {
          await db.doc(`Team/${currentTeam.id}`).update({
            score: firebase.firestore.FieldValue.increment(submissionData.pointsAwarded)
          });
        }
      }
    }
    
    const collection = isGeneral ? 'UserQuestProgress' : 'TeamQuestProgress';
    
    if (progressId) {
      await db.collection(collection).doc(progressId).update(submissionData);
    } else {
      await db.collection(collection).add(submissionData);
    }
    
    const statusMsg = submissionData.status === 'completed' ? 
      `Quest completed! You earned ${submissionData.pointsAwarded} points! 🎉` :
      submissionData.status === 'rejected' ?
      'Incorrect answer. Try again!' :
      'Submission sent for review!';
    
    alert(statusMsg);
    form.reset();
  } catch (error) {
    console.error('Submission error:', error);
    alert('Error: ' + error.message);
  }
}

async function useHint(questId) {
  if (!currentTeam || currentTeam.hintCount <= 0) {
    alert('No hints available');
    return;
  }
  
  try {
    const questDoc = await db.doc(`Quest/${questId}`).get();
    const quest = questDoc.data();
    
    if (!quest.hint) {
      alert('No hint available for this quest');
      return;
    }
    
    await db.doc(`Team/${currentTeam.id}`).update({
      hintCount: firebase.firestore.FieldValue.increment(-1)
    });
    
    alert(`Hint: ${quest.hint}`);
    
    currentTeam.hintCount--;
    document.getElementById('teamHints').textContent = `${currentTeam.hintCount} hints`;
  } catch (error) {
    console.error('Hint error:', error);
    alert('Error getting hint');
  }
}

function loadMessages() {
  if (!currentTeam) return;
  
  const teamRef = db.doc(`Team/${currentTeam.id}`);
  const unsub = db.collection('Message')
    .where('team', '==', teamRef)
    .orderBy('createdAt', 'asc')
    .onSnapshot(snapshot => {
      const container = document.getElementById('chatMessages');
      container.innerHTML = '';
      
      snapshot.forEach(async doc => {
        const msg = doc.data();
        const card = await createMessageCard(msg);
        container.appendChild(card);
      });
      
      container.scrollTop = container.scrollHeight;
    });
  
  unsubscribers.push(unsub);
}

async function createMessageCard(msg) {
  const div = document.createElement('div');
  
  const senderDoc = await msg.sender.get();
  const senderData = senderDoc.data();
  
  const isOwn = senderDoc.id === currentUser.uid;
  div.className = `message ${isOwn ? 'own' : ''}`;
  
  const time = msg.createdAt ? new Date(msg.createdAt.toDate()).toLocaleTimeString() : 'Just now';
  const isAdmin = senderData.role === 'admin';
  const badge = isAdmin ? '<span class="message-badge">Admin</span>' : '';
  
  div.innerHTML = `
    <img src="${senderData.photoUrl || 'https://via.placeholder.com/36'}" class="message-avatar">
    <div class="message-content">
      <div class="message-header">
        <span class="message-sender">${escapeHtml(senderData.displayName)}</span>
        ${badge}
        <span class="message-time">${time}</span>
      </div>
      <div class="message-text">${escapeHtml(msg.content)}</div>
    </div>
  `;
  
  return div;
}

async function sendMessage() {
  const input = document.getElementById('chatInput');
  const content = input.value.trim();
  
  const targetTeam = currentUserData.role === 'admin' && adminSelectedTeam ? adminSelectedTeam : currentTeam;
  
  if (!content || !targetTeam) return;
  
  try {
    await db.collection('Message').add({
      content: content,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      sender: db.doc('User/' + currentUser.uid),
      team: db.doc('Team/' + targetTeam.id),
      isReadByAdmin: currentUserData.role === 'admin',
      isReadByTeam: currentUserData.role !== 'admin'
    });
    
    input.value = '';
  } catch (error) {
    console.error('Message error:', error);
    alert('Error sending message');
  }
}

async function loadAdminData() {
  const teams = await db.collection('Team').get();
  document.getElementById('totalTeams').textContent = teams.size;
  
  const publishedQuests = await db.collection('Quest')
    .where('status', '==', 'published').get();
  document.getElementById('totalQuests').textContent = publishedQuests.size;
  
  const pending = await db.collection('TeamQuestProgress')
    .where('status', '==', 'pending').get();
  const pendingUser = await db.collection('UserQuestProgress')
    .where('status', '==', 'pending').get();
  document.getElementById('pendingSubmissions').textContent = pending.size + pendingUser.size;
  
  const teamsList = document.getElementById('adminTeamsList');
  const allTeamsList = document.getElementById('allTeamsList');
  teamsList.innerHTML = '';
  allTeamsList.innerHTML = '';
  
  for (const doc of teams.docs) {
    const team = { id: doc.id, ...doc.data() };
    
    const members = await db.collection('User')
      .where('team', '==', doc.ref).get();
    
    const completed = await db.collection('TeamQuestProgress')
      .where('team', '==', doc.ref)
      .where('status', '==', 'completed').get();
    
    const item = `
      <div class="team-item">
        <div class="team-item-info">
          <h3>${escapeHtml(team.name)}</h3>
          <div class="team-item-stats">
            <span>${members.size} members</span>
            <span>${team.score || 0} points</span>
            <span>${completed.size} completed</span>
            <span>${team.hintCount || 0} hints</span>
          </div>
        </div>
      </div>
    `;
    
    teamsList.innerHTML += item;
    allTeamsList.innerHTML += item;
  }
  
  loadPendingSubmissions();
}

async function loadPendingSubmissions() {
  const container = document.getElementById('pendingSubmissionsList');
  container.innerHTML = '';
  
  const teamPending = await db.collection('TeamQuestProgress')
    .where('status', '==', 'pending').get();
  
  const userPending = await db.collection('UserQuestProgress')
    .where('status', '==', 'pending').get();
  
  if (teamPending.empty && userPending.empty) {
    container.innerHTML = '<div class="empty-state"><div class="empty-state-icon"></div><div class="empty-state-text">No pending submissions</div></div>';
    return;
  }
  
  for (const doc of teamPending.docs) {
    const sub = { id: doc.id, ...doc.data() };
    const card = await createSubmissionCard(sub, 'team');
    container.appendChild(card);
  }
  
  for (const doc of userPending.docs) {
    const sub = { id: doc.id, ...doc.data() };
    const card = await createSubmissionCard(sub, 'user');
    container.appendChild(card);
  }
}

async function createSubmissionCard(sub, type) {
  const card = document.createElement('div');
  card.className = 'card';
  
  const questDoc = await sub.quest.get();
  const quest = questDoc.data();
  
  let submitterInfo = '';
  if (type === 'team') {
    const teamDoc = await sub.team.get();
    submitterInfo = `Team: ${teamDoc.data().name}`;
  } else {
    const userDoc = await db.doc(`User/${sub.userId}`).get();
    submitterInfo = `User: ${userDoc.data().displayName}`;
  }
  
  const time = sub.submittedAt ? new Date(sub.submittedAt.toDate()).toLocaleString() : 'Just now';
  
  let content = `
    <div class="card-header">
      <div>
        <h3 class="card-title">${escapeHtml(quest.title)}</h3>
        <p class="text-muted">${submitterInfo} • ${time}</p>
      </div>
      <span class="card-badge badge-pending">Pending</span>
    </div>
  `;
  
  if (sub.submittedAnswer) {
    content += `<p><strong>Answer:</strong> ${escapeHtml(sub.submittedAnswer)}</p>`;
  }
  
  if (sub.mediaUrl) {
    content += `<p><strong>Media:</strong> <a href="${sub.mediaUrl}" target="_blank">View file</a></p>`;
  }
  
  if (sub.submissionDescription) {
    content += `<p><strong>Description:</strong> ${escapeHtml(sub.submissionDescription)}</p>`;
  }
  
  content += `
    <div class="quest-actions">
      <button onclick="approveSubmission('${sub.id}', '${type}', ${quest.points || 10})" class="btn btn-success">Approve</button>
      <button onclick="rejectSubmission('${sub.id}', '${type}')" class="btn btn-danger">Reject</button>
    </div>
  `;
  
  card.innerHTML = content;
  return card;
}

async function approveSubmission(subId, type, points) {
  const feedback = prompt('Add feedback (optional):') || 'Approved';
  
  try {
    const collection = type === 'team' ? 'TeamQuestProgress' : 'UserQuestProgress';
    const subDoc = await db.collection(collection).doc(subId).get();
    const sub = subDoc.data();
    
    await db.collection(collection).doc(subId).update({
      status: 'completed',
      pointsAwarded: points,
      adminFeedback: feedback
    });
    
    if (type === 'team' && sub.team) {
      await sub.team.update({
        score: firebase.firestore.FieldValue.increment(points)
      });
    }
    
    alert('Submission approved!');
    loadPendingSubmissions();
  } catch (error) {
    console.error('Approve error:', error);
    alert('Error approving');
  }
}

async function rejectSubmission(subId, type) {
  const reason = prompt('Reason for rejection:');
  if (!reason) return;
  
  try {
    const collection = type === 'team' ? 'TeamQuestProgress' : 'UserQuestProgress';
    await db.collection(collection).doc(subId).update({
      status: 'rejected',
      adminFeedback: reason
    });
    
    alert('Submission rejected');
    loadPendingSubmissions();
  } catch (error) {
    console.error('Reject error:', error);
    alert('Error rejecting');
  }
}

function loadQuestBank() {
  const unsub = db.collection('Quest')
    .where('status', '==', 'draft')
    .orderBy('createdAt', 'desc')
    .onSnapshot(snapshot => {
      const container = document.getElementById('questBankList');
      
      if (snapshot.empty) {
        container.innerHTML = '<div class="empty-state"><div class="empty-state-icon"></div><div class="empty-state-text">No drafts yet</div></div>';
        return;
      }
      
      container.innerHTML = '';
      snapshot.forEach(doc => {
        const quest = { id: doc.id, ...doc.data() };
        container.appendChild(createQuestBankCard(quest));
      });
    });
  
  unsubscribers.push(unsub);
}

function createQuestBankCard(quest) {
  const card = document.createElement('div');
  card.className = 'quest-bank-card';
  
  const type = quest.type === 'word' ? 'Word' : 'Media';
  const scope = quest.isGeneral ? 'General' : 'Team';
  
  card.innerHTML = `
    <div class="quest-bank-header">
      <h4 class="quest-bank-title">${escapeHtml(quest.title)}</h4>
      <span class="card-badge badge-draft">Draft</span>
    </div>
    <p>${escapeHtml(quest.description)}</p>
    <div class="quest-bank-meta">
      <span class="card-badge badge-${quest.type}">${type}</span>
      <span class="card-badge badge-${quest.isGeneral ? 'general' : 'team'}">${scope}</span>
      <span class="card-badge">${quest.points || 10} pts</span>
      ${quest.autoApprove ? '<span class="card-badge badge-auto">Auto</span>' : ''}
      ${quest.dependsOnQuest ? '<span class="card-badge badge-chained">Chained</span>' : ''}
    </div>
    <div class="quest-bank-actions">
      <button onclick="publishQuest('${quest.id}')" class="btn btn-small btn-primary">Publish</button>
      <button onclick="deleteQuest('${quest.id}')" class="btn btn-small btn-danger">Delete</button>
    </div>
  `;
  
  return card;
}

async function publishQuest(questId) {
  try {
    await db.doc(`Quest/${questId}`).update({
      status: 'published',
      publishedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    alert('Quest published!');
  } catch (error) {
    console.error('Publish error:', error);
    alert('Error publishing quest');
  }
}

async function deleteQuest(questId) {
  if (!confirm('Delete this quest permanently?')) return;
  
  try {
    await db.doc(`Quest/${questId}`).delete();
    alert('Quest deleted');
  } catch (error) {
    console.error('Delete error:', error);
    alert('Error deleting quest');
  }
}

function loadPublishedQuests() {
  const generalUnsub = db.collection('Quest')
    .where('status', '==', 'published')
    .where('isGeneral', '==', true)
    .orderBy('createdAt', 'desc')
    .onSnapshot(snapshot => {
      const container = document.getElementById('publishedGeneralList');
      
      if (snapshot.empty) {
        container.innerHTML = '<div class="empty-state"><div class="empty-state-icon"></div><div class="empty-state-text">No published general quests</div></div>';
        return;
      }
      
      container.innerHTML = '';
      snapshot.forEach(doc => {
        const quest = { id: doc.id, ...doc.data() };
        container.appendChild(createPublishedQuestCard(quest));
      });
    });
  
  unsubscribers.push(generalUnsub);
  
  const teamUnsub = db.collection('Quest')
    .where('status', '==', 'published')
    .where('isGeneral', '==', false)
    .orderBy('createdAt', 'desc')
    .onSnapshot(snapshot => {
      const container = document.getElementById('publishedTeamList');
      
      if (snapshot.empty) {
        container.innerHTML = '<div class="empty-state"><div class="empty-state-icon"></div><div class="empty-state-text">No published team quests</div></div>';
        return;
      }
      
      container.innerHTML = '';
      snapshot.forEach(doc => {
        const quest = { id: doc.id, ...doc.data() };
        container.appendChild(createPublishedQuestCard(quest));
      });
    });
  
  unsubscribers.push(teamUnsub);
}

function createPublishedQuestCard(quest) {
  const card = document.createElement('div');
  card.className = 'quest-bank-card';
  
  const type = quest.type === 'word' ? 'Word' : 'Media';
  const scope = quest.isGeneral ? 'General' : 'Team';
  
  card.innerHTML = `
    <div class="quest-bank-header">
      <h4 class="quest-bank-title">${escapeHtml(quest.title)}</h4>
      <span class="card-badge badge-published">Published</span>
    </div>
    <p>${escapeHtml(quest.description)}</p>
    <div class="quest-bank-meta">
      <span class="card-badge badge-${quest.type}">${type}</span>
      <span class="card-badge badge-${quest.isGeneral ? 'general' : 'team'}">${scope}</span>
      <span class="card-badge">${quest.points || 10} pts</span>
      ${quest.autoApprove ? '<span class="card-badge badge-auto">Auto</span>' : ''}
      ${quest.dependsOnQuest ? '<span class="card-badge badge-chained">Chained</span>' : ''}
    </div>
    <div class="quest-bank-actions">
      <button onclick="unpublishQuest('${quest.id}')" class="btn btn-small btn-secondary">Move to Bank</button>
      <button onclick="deleteQuest('${quest.id}')" class="btn btn-small btn-danger">Delete</button>
    </div>
  `;
  
  return card;
}

async function unpublishQuest(questId) {
  try {
    await db.doc(`Quest/${questId}`).update({
      status: 'draft'
    });
    alert('Quest moved to bank');
  } catch (error) {
    console.error('Unpublish error:', error);
    alert('Error moving quest');
  }
}

async function createQuest(event) {
  event.preventDefault();
  const form = event.target;
  const fd = new FormData(form);
  
  try {
    const questData = {
      title: fd.get('title'),
      description: fd.get('description'),
      type: fd.get('type'),
      points: parseInt(fd.get('points')),
      hint: fd.get('hint') || null,
      answer: fd.get('answer') || null,
      status: fd.get('status'),
      autoApprove: fd.get('autoApprove') === 'on',
      isGeneral: fd.get('isGeneral') === 'true',
      team: null,
      dependsOnQuest: null,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      createdBy: db.doc(`User/${currentUser.uid}`)
    };
    
    if (!questData.isGeneral && fd.get('teamId')) {
      questData.team = db.doc(`Team/${fd.get('teamId')}`);
    }
    
    if (fd.get('dependsOnQuestId')) {
      questData.dependsOnQuest = db.doc(`Quest/${fd.get('dependsOnQuestId')}`);
    }
    
    if (questData.status === 'published') {
      questData.publishedAt = firebase.firestore.FieldValue.serverTimestamp();
    }
    
    await db.collection('Quest').add(questData);
    
    const msg = questData.status === 'draft' ? 'saved to Quest Bank' : 'published';
    alert(`Quest ${msg}!`);
    form.reset();
    closeModal('questModal');
  } catch (error) {
    console.error('Create quest error:', error);
    alert('Error: ' + error.message);
  }
}

async function createAnnouncement(event) {
  event.preventDefault();
  const form = event.target;
  const fd = new FormData(form);
  
  try {
    await db.collection('Announcement').add({
      title: fd.get('title'),
      content: fd.get('content'),
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      admin: db.doc('User/' + currentUser.uid)
    });
    
    alert('Announcement published!');
    form.reset();
    closeModal('announcementModal');
  } catch (error) {
    console.error('Announcement error:', error);
    alert('Error: ' + error.message);
  }
}

async function createTeam(event) {
  event.preventDefault();
  const form = event.target;
  const fd = new FormData(form);
  
  try {
    await db.collection('Team').add({
      name: fd.get('name'),
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      hintCount: parseInt(fd.get('hintCount')),
      score: 0
    });
    
    alert('Team created!');
    form.reset();
    closeModal('teamModal');
  } catch (error) {
    console.error('Team creation error:', error);
    alert('Error: ' + error.message);
  }
}

async function userCreateTeam(event) {
  event.preventDefault();
  const form = event.target;
  const fd = new FormData(form);
  
  try {
    const teamRef = await db.collection('Team').add({
      name: fd.get('name'),
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      hintCount: 3,
      score: 0
    });
    
    await db.doc(`User/${currentUser.uid}`).update({
      team: teamRef
    });
    
    alert('Team created! Refreshing...');
    closeModal('userTeamModal');
    window.location.reload();
  } catch (error) {
    console.error('User team creation error:', error);
    alert('Error: ' + error.message);
  }
}

async function openJoinTeamModal() {
  openModal('joinTeamModal');
  
  try {
    const teams = await db.collection('Team').get();
    const container = document.getElementById('availableTeamsList');
    
    if (teams.empty) {
      container.innerHTML = '<div class="empty-state"><div class="empty-state-icon"></div><div class="empty-state-text">No teams available</div></div>';
      return;
    }
    
    container.innerHTML = '';
    
    for (const doc of teams.docs) {
      const team = { id: doc.id, ...doc.data() };
      
      const members = await db.collection('User')
        .where('team', '==', doc.ref).get();
      
      const card = document.createElement('div');
      card.className = 'card team-card';
      card.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div>
            <h3>${escapeHtml(team.name)}</h3>
            <p class="text-muted">${members.size} members | ${team.score || 0} points</p>
          </div>
          <button onclick="joinTeam('${doc.id}')" class="btn btn-primary">Join</button>
        </div>
      `;
      container.appendChild(card);
    }
  } catch (error) {
    console.error('Load teams error:', error);
    alert('Error loading teams');
  }
}

async function joinTeam(teamId) {
  try {
    const teamRef = db.doc(`Team/${teamId}`);
    
    await db.doc(`User/${currentUser.uid}`).update({
      team: teamRef
    });
    
    alert('Joined team! Refreshing...');
    closeModal('joinTeamModal');
    window.location.reload();
  } catch (error) {
    console.error('Join team error:', error);
    alert('Error: ' + error.message);
  }
}

async function openModal(modalId) {
  document.getElementById(modalId).classList.add('active');
  
  if (modalId === 'questModal') {
    const teams = await db.collection('Team').get();
    const select = document.getElementById('teamSelect');
    select.innerHTML = '<option value="">Select team...</option>';
    teams.forEach(doc => {
      const opt = document.createElement('option');
      opt.value = doc.id;
      opt.textContent = doc.data().name;
      select.appendChild(opt);
    });
    
    const publishedQuests = await db.collection('Quest')
      .where('status', '==', 'published').get();
    const depSelect = document.getElementById('dependsOnSelect');
    depSelect.innerHTML = '<option value="">Select quest...</option>';
    publishedQuests.forEach(doc => {
      const opt = document.createElement('option');
      opt.value = doc.id;
      opt.textContent = doc.data().title;
      depSelect.appendChild(opt);
    });
  }
}

function closeModal(modalId) {
  document.getElementById(modalId).classList.remove('active');
}

function toggleTeamSelect(isGeneral) {
  const group = document.getElementById('teamSelectGroup');
  if (isGeneral === 'true') {
    group.classList.add('hidden');
  } else {
    group.classList.remove('hidden');
  }
}

function toggleChaining(enabled) {
  const group = document.getElementById('dependsOnGroup');
  if (enabled) {
    group.classList.remove('hidden');
  } else {
    group.classList.add('hidden');
  }
}

function updateQuestTypeFields(type) {
  const answerField = document.getElementById('answerField');
  if (type === 'word') {
    answerField.classList.remove('hidden');
  } else {
    answerField.classList.add('hidden');
  }
}

function updateAutoApproveNote(checked) {
  const note = document.getElementById('autoApproveNote');
  if (checked) {
    note.textContent = 'Word quests will be checked automatically. Media quests will be approved immediately.';
  } else {
    note.textContent = 'All submissions will require manual review by admin.';
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function openUserCreateTeamModal() {
  openModal('userTeamModal');
}