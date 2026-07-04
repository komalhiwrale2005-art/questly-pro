const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db/database');

const xpForLevel = (lvl) => lvl * 500;

// Register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'All fields required' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
    const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (exists) return res.status(409).json({ error: 'Email already registered' });
    const hash = await bcrypt.hash(password, 12);
    const result = db.prepare('INSERT INTO users (name,email,password) VALUES (?,?,?)').run(name, email, hash);
    req.session.userId = result.lastInsertRowid;
    const user = db.prepare('SELECT id,name,email,avatar,xp,level,streak,total_quizzes,role,theme FROM users WHERE id=?').get(result.lastInsertRowid);
    res.json({ success: true, user });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user || !user.password) return res.status(401).json({ error: 'Invalid credentials' });
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
    req.session.userId = user.id;
    const safe = db.prepare('SELECT id,name,email,avatar,xp,level,streak,total_quizzes,role,theme,badges FROM users WHERE id=?').get(user.id);
    res.json({ success: true, user: safe });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Firebase / Google Sign-In (creates or finds user)
router.post('/firebase', async (req, res) => {
  try {
    const { uid, name, email, photoURL } = req.body;
    if (!uid || !email) return res.status(400).json({ error: 'UID and email required' });
    let user = db.prepare('SELECT * FROM users WHERE firebase_uid = ? OR email = ?').get(uid, email);
    if (!user) {
      const result = db.prepare('INSERT INTO users (firebase_uid,name,email,avatar) VALUES (?,?,?,?)').run(uid, name, email, photoURL || 'default');
      user = db.prepare('SELECT * FROM users WHERE id=?').get(result.lastInsertRowid);
    } else if (!user.firebase_uid) {
      db.prepare('UPDATE users SET firebase_uid=?, avatar=? WHERE id=?').run(uid, photoURL || user.avatar, user.id);
    }
    req.session.userId = user.id;
    const safe = db.prepare('SELECT id,name,email,avatar,xp,level,streak,total_quizzes,role,theme,badges FROM users WHERE id=?').get(user.id);
    res.json({ success: true, user: safe });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Send OTP (simulated — plug in real SMTP for production)
router.post('/send-otp', (req, res) => {
  const { email } = req.body;
  const user = db.prepare('SELECT id FROM users WHERE email=?').get(email);
  if (!user) return res.status(404).json({ error: 'Email not found' });
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expires = Date.now() + 10 * 60 * 1000; // 10 min
  db.prepare('UPDATE users SET otp=?,otp_expires=? WHERE email=?').run(otp, expires, email);
  console.log(`OTP for ${email}: ${otp}`); // In prod: send via SMTP
  res.json({ success: true, message: 'OTP sent (check server console in dev)' });
});

// Verify OTP
router.post('/verify-otp', (req, res) => {
  const { email, otp } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(email);
  if (!user || user.otp !== otp || Date.now() > user.otp_expires) {
    return res.status(401).json({ error: 'Invalid or expired OTP' });
  }
  db.prepare('UPDATE users SET otp=NULL,otp_expires=NULL WHERE id=?').run(user.id);
  req.session.userId = user.id;
  const safe = db.prepare('SELECT id,name,email,avatar,xp,level,streak,total_quizzes,role,theme,badges FROM users WHERE id=?').get(user.id);
  res.json({ success: true, user: safe });
});

// Me
router.get('/me', (req, res) => {
  if (!req.session.userId) return res.json({ user: null });
  const user = db.prepare('SELECT id,name,email,avatar,xp,level,streak,total_quizzes,correct_answers,total_questions,role,theme,badges FROM users WHERE id=?').get(req.session.userId);
  res.json({ user: user || null });
});

// Logout
router.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ success: true }));
});

module.exports = router;
