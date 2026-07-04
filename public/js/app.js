/* ═══════════════════════════════════════════
   QUESTLY — Frontend App  (app.js)
   Single-page app controller
═══════════════════════════════════════════ */

'use strict';

// ── State ──────────────────────────────────
const state = {
  user: null,
  currentPage: 'home',
  quiz: {
    questions: [],
    current: 0,
    score: 0,
    answers: [],
    topic: '',
    category: '',
    startTime: null,
    timer: null,
    timePerQuestion: 30,
    lastHistoryId: null
  },
  quizzes: [],
  leaderboard: [],
  history: [],
  bookmarks: [],
  filterCategory: 'All'
};

// ── Firebase (optional — configure in .env) ─
let firebaseAuth = null;
try {
  const cfg = window.__FIREBASE_CONFIG__;
  if (cfg && cfg.apiKey) {
    firebase.initializeApp(cfg);
    firebaseAuth = firebase.auth();
  }
} catch (e) { /* Firebase not configured */ }

// ══════════════════════════════════════════
//  INIT
// ══════════════════════════════════════════
document.addEventListener('DOMContentLoaded', async () => {
  setupOTPBoxes();
  applyTheme(localStorage.getItem('theme') || 'dark');
  await checkSession();
  hideLoading();
});

async function checkSession() {
  try {
    const r = await api('/api/auth/me');
    if (r.user) {
      state.user = r.user;
      enterApp();
    } else {
      showScreen('auth');
    }
  } catch {
    showScreen('auth');
  }
}

// ══════════════════════════════════════════
//  SCREEN MANAGEMENT
// ══════════════════════════════════════════
function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const s = document.getElementById(`screen-${name}`);
  if (s) s.classList.add('active');
}

function enterApp() {
  showScreen('app');
  updateSidebar();
  setGreeting();
  navigate('home');
}

function navigate(page) {
  showScreen('app');
  state.currentPage = page;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const pg = document.getElementById(`page-${page}`);
  if (pg) pg.classList.add('active');

  document.querySelectorAll('.nav-link').forEach(l => {
    l.classList.toggle('active', l.dataset.page === page);
  });
  document.querySelectorAll('.mobile-nav-item').forEach(l => {
    l.classList.toggle('active', l.dataset.nav === page);
  });

  closeSidebar();

  switch (page) {
    case 'home':        loadHome(); break;
    case 'browse':      loadBrowse(); break;
    case 'leaderboard': loadLeaderboard('all'); break;
    case 'progress':    loadProgress(); break;
    case 'bookmarks':   loadBookmarks(); break;
    case 'profile':     loadProfile(); break;
    case 'admin':       loadAdmin(); break;
  }
}

// ══════════════════════════════════════════
//  AUTH
// ══════════════════════════════════════════
function switchTab(tabName) {
  document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
  document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
  document.getElementById(`tab-${tabName}`).classList.add('active');
}

document.querySelectorAll('.auth-tab').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

async function authLogin() {
  const email = val('login-email'), password = val('login-password');
  if (!email || !password) return toast('Enter email and password', 'error');
  try {
    const r = await api('/api/auth/login', 'POST', { email, password });
    state.user = r.user;
    toast(`Welcome back, ${r.user.name}! 👋`, 'success');
    enterApp();
  } catch (e) { toast(e.message, 'error'); }
}

async function authRegister() {
  const name = val('reg-name'), email = val('reg-email'), password = val('reg-password');
  if (!name || !email || !password) return toast('All fields required', 'error');
  try {
    const r = await api('/api/auth/register', 'POST', { name, email, password });
    state.user = r.user;
    toast(`Account created! Welcome, ${r.user.name}! 🎉`, 'success');
    enterApp();
  } catch (e) { toast(e.message, 'error'); }
}

async function googleSignIn() {
  if (!firebaseAuth) return toast('Firebase not configured — set up .env first', 'info');
  try {
    const provider = new firebase.auth.GoogleAuthProvider();
    const result = await firebaseAuth.signInWithPopup(provider);
    const { uid, displayName, email, photoURL } = result.user;
    const r = await api('/api/auth/firebase', 'POST', { uid, name: displayName, email, photoURL });
    state.user = r.user;
    toast(`Welcome, ${r.user.name}! 🎉`, 'success');
    enterApp();
  } catch (e) { toast(e.message || 'Google sign-in failed', 'error'); }
}

async function sendOTP() {
  const email = val('otp-email');
  if (!email) return toast('Enter your email', 'error');
  try {
    await api('/api/auth/send-otp', 'POST', { email });
    document.getElementById('otp-step-1').style.display = 'none';
    document.getElementById('otp-step-2').style.display = 'block';
    toast('OTP sent! Check your email', 'success');
    document.querySelector('.otp-box').focus();
  } catch (e) { toast(e.message, 'error'); }
}

async function verifyOTP() {
  const boxes = document.querySelectorAll('.otp-box');
  const otp = Array.from(boxes).map(b => b.value).join('');
  if (otp.length !== 6) return toast('Enter all 6 digits', 'error');
  try {
    const r = await api('/api/auth/verify-otp', 'POST', { email: val('otp-email'), otp });
    state.user = r.user;
    toast('Verified! Welcome back! 🎉', 'success');
    enterApp();
  } catch (e) { toast(e.message, 'error'); }
}

function setupOTPBoxes() {
  const boxes = document.querySelectorAll('.otp-box');
  boxes.forEach((box, i) => {
    box.addEventListener('input', () => {
      if (box.value && i < boxes.length - 1) boxes[i + 1].focus();
    });
    box.addEventListener('keydown', e => {
      if (e.key === 'Backspace' && !box.value && i > 0) boxes[i - 1].focus();
    });
  });
}

async function logout() {
  await api('/api/auth/logout', 'POST');
  state.user = null;
  if (firebaseAuth) firebaseAuth.signOut().catch(() => {});
  toast('Signed out', 'info');
  showScreen('auth');
}

// ══════════════════════════════════════════
//  HOME
// ══════════════════════════════════════════
async function loadHome() {
  setGreeting();
  renderHomeStats();
  await loadFeaturedQuizzes();
  renderCategories();
  await loadRecentActivity();
  await loadDailyQuiz();
}

function setGreeting() {
  const hr = new Date().getHours();
  const time = hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening';
  setHTML('greeting-time', time);
  setHTML('greeting-name', state.user?.name?.split(' ')[0] || 'there');
  setHTML('streak-count', state.user?.streak || 0);
}

function renderHomeStats() {
  const u = state.user || {};
  const acc = u.total_questions > 0 ? Math.round((u.correct_answers / u.total_questions) * 100) : 0;
  setHTML('home-stats', `
    <div class="stat-card"><div class="stat-icon">🏆</div><div class="stat-value">${u.total_quizzes || 0}</div><div class="stat-label">Quizzes Taken</div></div>
    <div class="stat-card"><div class="stat-icon">⚡</div><div class="stat-value">${u.xp || 0}</div><div class="stat-label">Total XP</div></div>
    <div class="stat-card"><div class="stat-icon">🎯</div><div class="stat-value">${acc}%</div><div class="stat-label">Accuracy</div></div>
    <div class="stat-card"><div class="stat-icon">📈</div><div class="stat-value">Lv ${u.level || 1}</div><div class="stat-label">Current Level</div></div>
  `);
}

async function loadFeaturedQuizzes() {
  try {
    const r = await api('/api/quiz?featured=1');
    state.quizzes = r.quizzes;
    setHTML('featured-quizzes', r.quizzes.length
      ? r.quizzes.map(quizCard).join('')
      : '<p class="muted">No featured quizzes yet.</p>');
  } catch {}
}

async function loadDailyQuiz() {
  try {
    const r = await api('/api/quiz?daily=1');
    if (r.quizzes.length) {
      const q = r.quizzes[0];
      setHTML('daily-title', q.title);
      setHTML('daily-desc', q.description || 'Test your knowledge today!');
      window._dailyQuizId = q.id;
    }
  } catch {}
}

function startDailyQuiz() {
  if (window._dailyQuizId) startPrebuiltQuiz(window._dailyQuizId);
}

function renderCategories() {
  const cats = [
    { name: 'General Knowledge', icon: '🌍' },
    { name: 'Programming',       icon: '💻' },
    { name: 'Mathematics',       icon: '🔢' },
    { name: 'Science',           icon: '🔬' },
    { name: 'English',           icon: '📖' },
    { name: 'Current Affairs',   icon: '📰' },
    { name: 'Technology',        icon: '🚀' },
    { name: 'Aptitude',          icon: '🧠' },
  ];
  setHTML('categories-grid', cats.map(c => `
    <div class="category-chip" onclick="browseCat('${c.name}')">
      <div class="cat-icon">${c.icon}</div>
      <div class="cat-name">${c.name}</div>
    </div>`).join(''));
  setHTML('filter-chips',
    ['All', ...cats.map(c => c.name)].map(n => `
      <button class="filter-chip${n === state.filterCategory ? ' active' : ''}" onclick="filterBrowse('${n}')">${n}</button>`
    ).join(''));
}

function browseCat(cat) {
  state.filterCategory = cat;
  navigate('browse');
}

async function loadRecentActivity() {
  try {
    const r = await api('/api/quiz/history/me');
    const recent = (r.history || []).slice(0, 5);
    if (!recent.length) {
      setHTML('recent-activity', emptyState('🎯', 'No quizzes yet — take your first one!'));
      return;
    }
    setHTML('recent-activity', recent.map(h => {
      const pct = Math.round((h.score / h.total) * 100);
      return `<div class="activity-item">
        <div class="activity-icon">${pct >= 70 ? '✅' : pct >= 50 ? '⚠️' : '❌'}</div>
        <div class="activity-text"><strong>${h.topic}</strong> — ${h.score}/${h.total} correct (${pct}%)</div>
        <div class="activity-time">${timeAgo(h.created_at)}</div>
      </div>`;
    }).join(''));
  } catch {}
}

// ══════════════════════════════════════════
//  BROWSE
// ══════════════════════════════════════════
async function loadBrowse() {
  renderCategories();
  await searchQuizzes();
}

async function searchQuizzes() {
  const search = val('search-input');
  const cat = state.filterCategory !== 'All' ? state.filterCategory : '';
  try {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (cat)    params.set('category', cat);
    const r = await api('/api/quiz?' + params);
    state.quizzes = r.quizzes;
    setHTML('browse-grid', r.quizzes.length
      ? r.quizzes.map(quizCard).join('')
      : emptyState('🔍', 'No quizzes found. Try a different search.'));
  } catch {}
}

function filterBrowse(cat) {
  state.filterCategory = cat;
  document.querySelectorAll('.filter-chip').forEach(c => c.classList.toggle('active', c.textContent === cat));
  searchQuizzes();
}

function quizCard(q) {
  return `<div class="quiz-card" onclick="startPrebuiltQuiz(${q.id})">
    <div class="qc-category">${q.category}</div>
    <div class="qc-title">${q.title}</div>
    <p style="font-size:0.8rem;color:var(--text2);margin-bottom:0.6rem">${q.description || ''}</p>
    <div class="qc-meta">
      <span><span class="difficulty-dot diff-${q.difficulty}"></span>${cap(q.difficulty)}</span>
      <span>▶ ${q.plays} plays</span>
    </div>
  </div>`;
}

// ══════════════════════════════════════════
//  LEADERBOARD
// ══════════════════════════════════════════
async function loadLeaderboard(period, btn) {
  if (btn) {
    document.querySelectorAll('.period-tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
  }
  try {
    const r = await api(`/api/leaderboard?period=${period}`);
    const medals = ['🥇', '🥈', '🥉'];
    const rankCls = ['gold', 'silver', 'bronze'];
    setHTML('leaderboard-list', r.leaders.length
      ? r.leaders.map((l, i) => `
        <div class="leader-row${l.id === state.user?.id ? ' me' : ''}">
          <div class="rank ${rankCls[i] || ''}">${medals[i] || i + 1}</div>
          <div class="leader-avatar">${l.avatar?.length <= 2 ? l.avatar : l.name[0].toUpperCase()}</div>
          <div style="flex:1">
            <div class="leader-name">${l.name}${l.id === state.user?.id ? ' (You)' : ''}</div>
            <div class="leader-level">Level ${l.level} • ${l.quizzes || 0} quizzes</div>
          </div>
          <div class="leader-xp">⚡ ${l.period_xp || 0} XP</div>
        </div>`).join('')
      : emptyState('🏆', 'No data yet. Take a quiz to appear here!'));
  } catch {}
}

// ══════════════════════════════════════════
//  PROGRESS
// ══════════════════════════════════════════
async function loadProgress() {
  try {
    const [statsR, profileR] = await Promise.all([
      api('/api/user/stats'),
      api('/api/user/profile')
    ]);
    const u = profileR.user;
    const { history, categoryStats } = statsR;

    setHTML('progress-stats', `
      <div class="stat-card"><div class="stat-icon">🏆</div><div class="stat-value">${u.total_quizzes}</div><div class="stat-label">Total Quizzes</div></div>
      <div class="stat-card"><div class="stat-icon">🎯</div><div class="stat-value">${u.accuracy}%</div><div class="stat-label">Accuracy</div></div>
      <div class="stat-card"><div class="stat-icon">⚡</div><div class="stat-value">${u.xp}</div><div class="stat-label">Total XP</div></div>
      <div class="stat-card"><div class="stat-icon">🔥</div><div class="stat-value">${u.streak}</div><div class="stat-label">Day Streak</div></div>
    `);

    // XP chart (simple canvas bars)
    drawXPChart(history.slice(-14));

    // Category accuracy bars
    const bars = Object.entries(categoryStats).map(([cat, s]) => {
      const pct = s.total ? Math.round((s.correct / s.total) * 100) : 0;
      return `<div class="cat-bar-row">
        <div class="cat-bar-label">${cat}</div>
        <div class="cat-bar-track"><div class="cat-bar-fill" style="width:${pct}%"></div></div>
        <div class="cat-bar-pct">${pct}%</div>
      </div>`;
    }).join('');
    setHTML('category-bars', bars || '<p class="muted">Take more quizzes across categories to see breakdown.</p>');

    // History list
    const r = await api('/api/quiz/history/me');
    state.history = r.history;
    setHTML('history-list', r.history.length
      ? r.history.map(h => {
          const pct = Math.round((h.score / h.total) * 100);
          const cls = pct >= 70 ? 'good' : pct >= 50 ? 'ok' : 'bad';
          return `<div class="history-item">
            <div style="flex:1">
              <div class="hi-topic">${h.topic}</div>
              <div class="hi-meta">${h.category} • ${timeAgo(h.created_at)} • +${h.xp_earned} XP</div>
            </div>
            <div class="hi-score ${cls}">${pct}%</div>
            <button class="hi-pdf" onclick="downloadHistoryPDF(${h.id})">📄 PDF</button>
          </div>`;
        }).join('')
      : emptyState('📊', 'No quiz history yet!'));
  } catch (e) { console.error(e); }
}

function drawXPChart(history) {
  const canvas = document.getElementById('xp-chart');
  if (!canvas || !history.length) return;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.parentElement.clientWidth - 48;
  const H = 180;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.scale(dpr, dpr);

  const pad = { t: 20, r: 10, b: 30, l: 40 };
  const cw = W - pad.l - pad.r;
  const ch = H - pad.t - pad.b;
  const vals = history.map(h => h.xp_earned || 0);
  const maxV = Math.max(...vals, 1);

  // Grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = pad.t + (ch / 4) * i;
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + cw, y); ctx.stroke();
  }

  // Bar chart
  const bw = Math.max(6, (cw / vals.length) - 4);
  vals.forEach((v, i) => {
    const x = pad.l + (cw / vals.length) * i + (cw / vals.length - bw) / 2;
    const bh = (v / maxV) * ch;
    const y = pad.t + ch - bh;
    const grad = ctx.createLinearGradient(0, y, 0, y + bh);
    grad.addColorStop(0, '#7c6af7');
    grad.addColorStop(1, '#3b82f6');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, bw, bh, 3);
    ctx.fill();
  });

  // X labels (every nth)
  ctx.fillStyle = 'rgba(148,163,184,0.7)';
  ctx.font = '10px DM Sans';
  ctx.textAlign = 'center';
  const step = Math.ceil(vals.length / 7);
  history.forEach((h, i) => {
    if (i % step === 0) {
      const x = pad.l + (cw / vals.length) * i + (cw / vals.length) / 2;
      const d = new Date(h.created_at);
      ctx.fillText(`${d.getMonth() + 1}/${d.getDate()}`, x, H - 6);
    }
  });
}

// ══════════════════════════════════════════
//  BOOKMARKS
// ══════════════════════════════════════════
async function loadBookmarks() {
  try {
    const r = await api('/api/quiz/bookmarks/me');
    state.bookmarks = r.bookmarks;
    setHTML('bookmarks-list', r.bookmarks.length
      ? r.bookmarks.map(b => `
        <div class="bookmark-item" id="bm-${b.id}">
          <div class="bookmark-q">${b.question}</div>
          <div class="bookmark-a">✓ ${b.answer}</div>
          ${b.topic ? `<div class="bookmark-topic">📂 ${b.topic}</div>` : ''}
          <button class="bookmark-del" onclick="deleteBookmark(${b.id})">🗑</button>
        </div>`).join('')
      : emptyState('🔖', 'No bookmarks yet. Bookmark questions during a quiz!'));
  } catch {}
}

async function deleteBookmark(id) {
  await api(`/api/quiz/bookmark/${id}`, 'DELETE');
  document.getElementById(`bm-${id}`)?.remove();
  toast('Bookmark removed', 'info');
}

// ══════════════════════════════════════════
//  PROFILE
// ══════════════════════════════════════════
async function loadProfile() {
  try {
    const r = await api('/api/user/profile');
    const u = r.user;
    state.user = { ...state.user, ...u };
    updateSidebar();

    setHTML('profile-avatar', u.avatar?.length <= 2 ? u.avatar : u.name[0]);
    setHTML('profile-name', u.name);
    setHTML('profile-email', u.email);
    document.getElementById('edit-name').value = u.name;

    setHTML('profile-level-row', `
      <span class="level-badge">Level ${u.level}</span>
      <span class="level-badge" style="background:linear-gradient(135deg,#10b981,#06b6d4)">⚡ ${u.xp} XP</span>
      <span class="level-badge" style="background:linear-gradient(135deg,#f59e0b,#ef4444)">🔥 ${u.streak} streak</span>
    `);

    setHTML('profile-stats-grid', `
      <div class="stat-card"><div class="stat-icon">🏆</div><div class="stat-value">${u.total_quizzes}</div><div class="stat-label">Quizzes</div></div>
      <div class="stat-card"><div class="stat-icon">🎯</div><div class="stat-value">${u.accuracy}%</div><div class="stat-label">Accuracy</div></div>
      <div class="stat-card"><div class="stat-icon">✅</div><div class="stat-value">${u.correct_answers}</div><div class="stat-label">Correct</div></div>
      <div class="stat-card"><div class="stat-icon">📅</div><div class="stat-value">${u.streak}</div><div class="stat-label">Day Streak</div></div>
    `);

    const allBadges = [
      { id:'first_quiz', label:'First Quiz!',  icon:'🎯' },
      { id:'streak_3',   label:'On Fire!',     icon:'🔥' },
      { id:'streak_7',   label:'Week Warrior', icon:'⚡' },
      { id:'perfect',    label:'Perfectionist',icon:'💎' },
      { id:'quiz_10',    label:'Quiz Addict',  icon:'🏆' },
      { id:'quiz_50',    label:'Scholar',      icon:'📚' },
      { id:'level_5',    label:'Level 5',      icon:'⭐' },
    ];
    const earned = u.badges || [];
    setHTML('badges-grid', allBadges.map(b => {
      const e = earned.find(x => x.id === b.id);
      return `<div class="badge-item${e ? ' earned' : ''}">
        <div class="badge-icon">${b.icon}</div>
        <div class="badge-name">${b.label}</div>
        ${e ? `<div class="badge-date">${new Date(e.earned).toLocaleDateString()}</div>` : '<div class="badge-date" style="opacity:0.4">Locked</div>'}
      </div>`;
    }).join(''));
  } catch (e) { console.error(e); }
}

async function saveProfile() {
  const name = val('edit-name');
  if (!name) return toast('Name cannot be empty', 'error');
  try {
    await api('/api/user/profile', 'PATCH', { name });
    state.user.name = name;
    updateSidebar();
    setHTML('profile-name', name);
    setGreeting();
    toast('Profile updated ✓', 'success');
  } catch (e) { toast(e.message, 'error'); }
}

async function setAvatar(emoji) {
  try {
    await api('/api/user/profile', 'PATCH', { avatar: emoji });
    state.user.avatar = emoji;
    setHTML('profile-avatar', emoji);
    setHTML('sidebar-avatar', emoji);
    setHTML('mobile-avatar', emoji);
    document.getElementById('avatar-picker').classList.remove('open');
    toast('Avatar updated!', 'success');
  } catch (e) { toast(e.message, 'error'); }
}

// ══════════════════════════════════════════
//  ADMIN
// ══════════════════════════════════════════
async function loadAdmin() {
  try {
    const r = await api('/api/admin/stats');
    setHTML('admin-stats', `
      <div class="stat-card"><div class="stat-icon">👥</div><div class="stat-value">${r.users}</div><div class="stat-label">Users</div></div>
      <div class="stat-card"><div class="stat-icon">📝</div><div class="stat-value">${r.quizzes}</div><div class="stat-label">Quizzes</div></div>
      <div class="stat-card"><div class="stat-icon">🎮</div><div class="stat-value">${r.sessions}</div><div class="stat-label">Sessions</div></div>
    `);
    loadAdminQuizzes();
  } catch {}
}

async function loadAdminQuizzes() {
  const r = await api('/api/quiz');
  setHTML('admin-quiz-list', r.quizzes.map(q => `
    <div class="admin-quiz-row">
      <div class="admin-quiz-title">${q.title}</div>
      <span class="filter-chip">${q.category}</span>
      <div class="admin-actions">
        <button class="btn btn-sm btn-ghost" onclick="deleteAdminQuiz(${q.id})">🗑 Delete</button>
      </div>
    </div>`).join(''));
}

async function loadAdminUsers() {
  const r = await api('/api/admin/users');
  setHTML('admin-user-list', r.users.map(u => `
    <div class="admin-user-row">
      <div style="flex:1"><strong>${u.name}</strong><br><span style="font-size:0.8rem;color:var(--text2)">${u.email}</span></div>
      <span class="filter-chip">${u.role}</span>
      <span style="font-size:0.8rem;color:var(--text2)">Lv${u.level} • ${u.total_quizzes} quizzes</span>
      <div class="admin-actions">
        ${u.role !== 'admin'
          ? `<button class="btn btn-sm btn-ghost" onclick="makeAdmin(${u.id})">Make Admin</button>`
          : `<button class="btn btn-sm btn-ghost" onclick="removeAdmin(${u.id})">Remove Admin</button>`}
      </div>
    </div>`).join(''));
}

async function makeAdmin(id) {
  await api(`/api/admin/users/${id}`, 'PATCH', { role: 'admin' });
  toast('User promoted to admin', 'success');
  loadAdminUsers();
}

async function removeAdmin(id) {
  await api(`/api/admin/users/${id}`, 'PATCH', { role: 'user' });
  toast('Admin role removed', 'info');
  loadAdminUsers();
}

async function deleteAdminQuiz(id) {
  if (!confirm('Delete this quiz?')) return;
  await api(`/api/admin/quizzes/${id}`, 'DELETE');
  toast('Quiz deleted', 'info');
  loadAdminQuizzes();
}

function showAdminTab(tab, btn) {
  document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('admin-quizzes').style.display = tab === 'quizzes' ? 'block' : 'none';
  document.getElementById('admin-users').style.display  = tab === 'users'   ? 'block' : 'none';
  if (tab === 'users') loadAdminUsers();
  if (tab === 'quizzes') loadAdminQuizzes();
}

function openQuizModal()  { document.getElementById('quiz-modal').style.display = 'flex'; }
function closeQuizModal() { document.getElementById('quiz-modal').style.display = 'none'; }

async function adminSaveQuiz() {
  const title    = val('m-title');
  const description = val('m-desc');
  const category = document.getElementById('m-category').value;
  const difficulty = document.getElementById('m-diff').value;
  const featured = document.getElementById('m-featured').checked;
  const daily    = document.getElementById('m-daily').checked;
  let questions;
  try { questions = JSON.parse(val('m-questions')); } catch { return toast('Invalid JSON in questions field', 'error'); }
  if (!title || !questions.length) return toast('Title and questions required', 'error');
  try {
    await api('/api/admin/quizzes', 'POST', { title, description, category, difficulty, questions, featured, daily });
    toast('Quiz added!', 'success');
    closeQuizModal();
    loadAdminQuizzes();
  } catch (e) { toast(e.message, 'error'); }
}

// ══════════════════════════════════════════
//  QUIZ ENGINE
// ══════════════════════════════════════════
async function generateAIQuiz() {
  const topic    = val('ai-topic');
  const category = document.getElementById('ai-category').value;
  const difficulty = document.getElementById('ai-difficulty').value;
  const count    = parseInt(document.getElementById('ai-count').value);

  if (!topic.trim()) return toast('Enter a topic first!', 'error');

  const btn = document.getElementById('generate-btn');
  btn.disabled = true;
  btn.innerHTML = '<span>✨ Generating…</span>';

  try {
    const r = await api('/api/quiz/generate', 'POST', { topic, category, difficulty, count });
    startQuiz(r.questions, topic, category);
  } catch (e) {
    toast(e.message || 'Generation failed', 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<span>✨ Generate Quiz</span>';
  }
}

async function startPrebuiltQuiz(id) {
  try {
    showLoading();
    const r = await api(`/api/quiz/${id}`);
    hideLoading();
    startQuiz(r.quiz.questions, r.quiz.title, r.quiz.category);
  } catch (e) {
    hideLoading();
    toast('Could not load quiz', 'error');
  }
}

function startQuiz(questions, topic, category) {
  if (!questions || !questions.length) return toast('No questions available', 'error');
  state.quiz = {
    questions, topic, category,
    current: 0, score: 0,
    answers: new Array(questions.length).fill(null),
    startTime: Date.now(),
    timer: null,
    timePerQuestion: 30,
    lastHistoryId: null
  };
  showScreen('quiz');
  renderQuestion();
}

function renderQuestion() {
  const { questions, current } = state.quiz;
  const q = questions[current];
  clearTimer();

  setHTML('quiz-topic-label', state.quiz.topic);
  setHTML('q-counter', `${current + 1} / ${questions.length}`);
  setHTML('q-number', `Question ${current + 1}`);
  setHTML('q-text', q.question);
  setHTML('live-score', state.quiz.score);
  setHTML('live-total', current + 1);

  const fill = ((current) / questions.length) * 100;
  document.getElementById('quiz-progress-fill').style.width = fill + '%';

  const letters = ['A', 'B', 'C', 'D', 'E'];
  setHTML('options-grid', q.options.map((opt, i) => `
    <button class="option-btn" onclick="selectAnswer(${i})">
      <span class="option-letter">${letters[i]}</span>
      <span>${opt}</span>
    </button>`).join(''));

  document.getElementById('question-card').style.display = 'block';
  document.getElementById('answer-feedback').style.display = 'none';
  document.getElementById('bookmark-btn').textContent = '🔖 Bookmark';

  startTimer();
}

function startTimer() {
  let remaining = state.quiz.timePerQuestion;
  const circle = document.getElementById('timer-circle');
  const text = document.getElementById('timer-text');
  const circumference = 113;

  setHTML('timer-text', remaining);
  circle.style.stroke = 'var(--accent)';
  circle.style.strokeDashoffset = 0;

  state.quiz.timer = setInterval(() => {
    remaining--;
    text.textContent = remaining;
    const offset = circumference * (1 - remaining / state.quiz.timePerQuestion);
    circle.style.strokeDashoffset = offset;
    if (remaining <= 10) circle.style.stroke = 'var(--red)';
    if (remaining <= 0) {
      clearTimer();
      timeUp();
    }
  }, 1000);
}

function clearTimer() {
  if (state.quiz.timer) { clearInterval(state.quiz.timer); state.quiz.timer = null; }
}

function timeUp() {
  disableOptions();
  const q = state.quiz.questions[state.quiz.current];
  showFeedback(false, q.answer, -1, q.explanation);
}

function selectAnswer(idx) {
  clearTimer();
  const q = state.quiz.questions[state.quiz.current];
  const correct = idx === q.answer;
  state.quiz.answers[state.quiz.current] = { userAnswer: idx, answer: q.answer, question: q.question, options: q.options, explanation: q.explanation, correct };
  if (correct) state.quiz.score++;

  disableOptions();
  const btns = document.querySelectorAll('.option-btn');
  btns[idx].classList.add(correct ? 'correct' : 'wrong');
  btns[q.answer].classList.add('correct');

  showFeedback(correct, q.answer, idx, q.explanation);
}

function disableOptions() {
  document.querySelectorAll('.option-btn').forEach(b => b.disabled = true);
}

function showFeedback(correct, correctIdx, userIdx, explanation) {
  document.getElementById('question-card').style.display = 'none';
  const fb = document.getElementById('answer-feedback');
  fb.style.display = 'block';
  setHTML('feedback-icon', correct ? '✅' : userIdx === -1 ? '⏱️' : '❌');
  setHTML('feedback-text', correct ? 'Correct!' : userIdx === -1 ? "Time's up!" : 'Wrong Answer');
  setHTML('explanation-box', explanation || '');
}

async function nextQuestion() {
  state.quiz.current++;
  if (state.quiz.current >= state.quiz.questions.length) {
    await finishQuiz();
  } else {
    renderQuestion();
  }
}

async function finishQuiz() {
  clearTimer();
  const { questions, score, topic, category, startTime, answers } = state.quiz;
  const timeTaken = Date.now() - startTime;
  const isPerfect = score === questions.length;

  try {
    const r = await api('/api/quiz/submit', 'POST', {
      topic, category, score, total: questions.length,
      timeTaken, questions: answers, isPerfect
    });
    state.quiz.lastHistoryId = r.historyId;
    state.user = { ...state.user, xp: r.newXP, level: r.newLevel, streak: r.newStreak };
    updateSidebar();
    showResults(score, questions.length, timeTaken, r);
  } catch {
    showResults(score, questions.length, timeTaken, {});
  }
}

function showResults(score, total, timeTaken, serverData = {}) {
  showScreen('results');
  const pct = Math.round((score / total) * 100);
  const grade = pct >= 90 ? '🏆 Excellent!' : pct >= 70 ? '🎉 Great job!' : pct >= 50 ? '👍 Good effort!' : '💪 Keep practicing!';

  setHTML('results-pct', pct + '%');
  document.getElementById('results-circle').style.borderColor =
    pct >= 70 ? 'var(--green)' : pct >= 50 ? 'var(--yellow)' : 'var(--red)';
  setHTML('results-title', grade);
  setHTML('results-subtitle', `${score} of ${total} correct`);
  setHTML('xp-earned-text', `+${serverData.xpEarned || 0} XP`);

  const secs = Math.round(timeTaken / 1000);
  setHTML('results-stats-row', `
    <div class="result-stat"><div class="result-stat-value" style="color:var(--green)">${score}</div><div class="result-stat-label">Correct</div></div>
    <div class="result-stat"><div class="result-stat-value" style="color:var(--red)">${total - score}</div><div class="result-stat-label">Wrong</div></div>
    <div class="result-stat"><div class="result-stat-value">${secs}s</div><div class="result-stat-label">Time</div></div>
    <div class="result-stat"><div class="result-stat-value" style="color:var(--accent2)">Lv${serverData.newLevel || state.user?.level}</div><div class="result-stat-label">Level</div></div>
  `);

  if (serverData.levelUp) toast('🎉 Level Up! You reached Level ' + serverData.newLevel, 'success');

  const newBadges = serverData.newBadges || [];
  if (newBadges.length) {
    document.getElementById('new-badges').style.display = 'block';
    setHTML('new-badges-list', newBadges.map(b => `<div class="new-badge">${b.icon} ${b.label}</div>`).join(''));
    newBadges.forEach(b => toast(`Badge unlocked: ${b.icon} ${b.label}`, 'success'));
  } else {
    document.getElementById('new-badges').style.display = 'none';
  }
  document.getElementById('review-panel').style.display = 'none';
}

function reviewAnswers() {
  const panel = document.getElementById('review-panel');
  const visible = panel.style.display !== 'none';
  panel.style.display = visible ? 'none' : 'block';
  if (!visible) {
    setHTML('review-list', state.quiz.answers.map((a, i) => {
      if (!a) return '';
      const opts = a.options || [];
      return `<div class="review-item ${a.correct ? 'correct' : 'wrong'}">
        <div class="review-q">Q${i+1}: ${a.question}</div>
        <div class="review-a">
          Your answer: <span class="${a.correct ? 'correct-a' : 'your'}">${opts[a.userAnswer] ?? '(timed out)'}</span>
          ${!a.correct ? ` | Correct: <span class="correct-a">${opts[a.answer]}</span>` : ''}
        </div>
        ${a.explanation ? `<div style="font-size:0.78rem;color:var(--text2);margin-top:4px">${a.explanation}</div>` : ''}
      </div>`;
    }).join(''));
  }
}

function retakeQuiz() {
  startQuiz([...state.quiz.questions], state.quiz.topic, state.quiz.category);
}

function exitQuiz() {
  if (!confirm('Exit quiz? Progress will be lost.')) return;
  clearTimer();
  showScreen('app');
  navigate(state.currentPage);
}

async function bookmarkCurrent() {
  const q = state.quiz.questions[state.quiz.current];
  if (!q) return;
  try {
    await api('/api/quiz/bookmark', 'POST', {
      question: q.question,
      answer: q.options[q.answer],
      topic: state.quiz.topic
    });
    document.getElementById('bookmark-btn').textContent = '✅ Bookmarked';
    toast('Question bookmarked!', 'success');
  } catch {}
}

async function downloadPDF() {
  if (!state.quiz.lastHistoryId) return toast('Submit quiz first to get PDF', 'info');
  window.open(`/api/pdf/results/${state.quiz.lastHistoryId}`, '_blank');
}

async function downloadHistoryPDF(id) {
  window.open(`/api/pdf/results/${id}`, '_blank');
}

// ══════════════════════════════════════════
//  SIDEBAR / THEME
// ══════════════════════════════════════════
function updateSidebar() {
  const u = state.user;
  if (!u) return;
  const av = u.avatar?.length <= 2 ? u.avatar : u.name?.[0] || 'Q';
  setHTML('sidebar-avatar', av);
  setHTML('mobile-avatar', av);
  setHTML('sidebar-name', u.name || 'User');
  setHTML('sidebar-level-badge', `Lv ${u.level || 1}`);
  setHTML('sidebar-xp', `${u.xp || 0} XP`);
  if (u.role === 'admin') document.getElementById('admin-nav-link').style.display = 'block';
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  let overlay = document.getElementById('sidebar-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'sidebar-overlay';
    overlay.className = 'sidebar-overlay';
    overlay.onclick = closeSidebar;
    document.body.appendChild(overlay);
  }
  overlay.classList.toggle('active');
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-overlay')?.classList.remove('active');
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('theme', theme);
  setHTML('theme-icon', theme === 'dark' ? '☀️' : '🌙');
}

// ══════════════════════════════════════════
//  UTILS
// ══════════════════════════════════════════
async function api(path, method = 'GET', body = null) {
  const opts = { method, headers: { 'Content-Type': 'application/json' }, credentials: 'include' };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(path, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function toast(msg, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function setHTML(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
}

function val(id) {
  return (document.getElementById(id)?.value || '').trim();
}

function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : ''; }

function emptyState(icon, text) {
  return `<div class="empty-state"><div class="es-icon">${icon}</div><p>${text}</p></div>`;
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function togglePwd(inputId, btn) {
  const input = document.getElementById(inputId);
  if (input.type === 'password') { input.type = 'text'; btn.textContent = '🙈'; }
  else { input.type = 'password'; btn.textContent = '👁'; }
}

function showLoading() { document.getElementById('loading-overlay').classList.remove('hidden'); }
function hideLoading() { document.getElementById('loading-overlay').classList.add('hidden'); }

// Offline detection
window.addEventListener('online',  () => toast('Back online ✓', 'success'));
window.addEventListener('offline', () => toast('You are offline', 'error'));

// Close avatar picker on outside click
document.addEventListener('click', e => {
  const picker = document.getElementById('avatar-picker');
  if (picker && !picker.closest('.profile-avatar-wrap').contains(e.target)) {
    picker.classList.remove('open');
  }
});
