const router = require('express').Router();
const db = require('../db/database');
const { requireAdmin } = require('../middleware/auth');

router.get('/stats', requireAdmin, (req, res) => {
  const users = db.prepare('SELECT COUNT(*) as count FROM users').get();
  const quizzes = db.prepare('SELECT COUNT(*) as count FROM quizzes').get();
  const sessions = db.prepare('SELECT COUNT(*) as count FROM quiz_history').get();
  res.json({ users: users.count, quizzes: quizzes.count, sessions: sessions.count });
});

router.get('/users', requireAdmin, (req, res) => {
  const users = db.prepare('SELECT id,name,email,role,xp,level,total_quizzes,created_at FROM users ORDER BY created_at DESC').all();
  res.json({ users });
});

router.patch('/users/:id', requireAdmin, (req, res) => {
  const { role } = req.body;
  db.prepare('UPDATE users SET role=? WHERE id=?').run(role, req.params.id);
  res.json({ success: true });
});

router.delete('/users/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM users WHERE id=?').run(req.params.id);
  res.json({ success: true });
});

router.post('/quizzes', requireAdmin, (req, res) => {
  const { title, description, category, difficulty, questions, featured, daily } = req.body;
  const result = db.prepare('INSERT INTO quizzes (title,description,category,difficulty,questions,featured,daily,created_by) VALUES (?,?,?,?,?,?,?,?)')
    .run(title, description, category, difficulty, JSON.stringify(questions), featured ? 1 : 0, daily ? 1 : 0, req.user.id);
  res.json({ success: true, id: result.lastInsertRowid });
});

router.put('/quizzes/:id', requireAdmin, (req, res) => {
  const { title, description, category, difficulty, questions, featured, daily } = req.body;
  db.prepare('UPDATE quizzes SET title=?,description=?,category=?,difficulty=?,questions=?,featured=?,daily=? WHERE id=?')
    .run(title, description, category, difficulty, JSON.stringify(questions), featured ? 1 : 0, daily ? 1 : 0, req.params.id);
  res.json({ success: true });
});

router.delete('/quizzes/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM quizzes WHERE id=?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
