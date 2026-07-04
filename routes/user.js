const router = require('express').Router();
const db = require('../db/database');
const { requireAuth } = require('../middleware/auth');

router.get('/profile', requireAuth, (req, res) => {
  const user = db.prepare('SELECT id,name,email,avatar,xp,level,streak,total_quizzes,correct_answers,total_questions,badges,theme,created_at FROM users WHERE id=?').get(req.user.id);
  const accuracy = user.total_questions > 0 ? Math.round((user.correct_answers / user.total_questions) * 100) : 0;
  res.json({ user: { ...user, accuracy, badges: JSON.parse(user.badges || '[]') } });
});

router.patch('/profile', requireAuth, (req, res) => {
  const { name, avatar, theme } = req.body;
  db.prepare("UPDATE users SET name=COALESCE(?,name), avatar=COALESCE(?,avatar), theme=COALESCE(?,theme), updated_at=datetime('now') WHERE id=?")
    .run(name || null, avatar || null, theme || null, req.user.id);
  res.json({ success: true });
});

router.get('/stats', requireAuth, (req, res) => {
  const history = db.prepare('SELECT score,total,xp_earned,category,created_at FROM quiz_history WHERE user_id=? ORDER BY created_at ASC').all(req.user.id);
  const categoryStats = {};
  history.forEach(h => {
    if (!categoryStats[h.category]) categoryStats[h.category] = { total: 0, correct: 0, count: 0 };
    categoryStats[h.category].total += h.total;
    categoryStats[h.category].correct += h.score;
    categoryStats[h.category].count++;
  });
  res.json({ history, categoryStats });
});

module.exports = router;
