const router = require('express').Router();
const db = require('../db/database');

router.get('/', (req, res) => {
  const { period = 'all' } = req.query;
  let sql;
  if (period === 'week') {
    sql = `SELECT u.id,u.name,u.avatar,u.level,
      SUM(q.xp_earned) as period_xp, COUNT(q.id) as quizzes
      FROM users u LEFT JOIN quiz_history q ON u.id=q.user_id
      AND q.created_at >= datetime('now','-7 days')
      GROUP BY u.id ORDER BY period_xp DESC LIMIT 20`;
  } else if (period === 'month') {
    sql = `SELECT u.id,u.name,u.avatar,u.level,
      SUM(q.xp_earned) as period_xp, COUNT(q.id) as quizzes
      FROM users u LEFT JOIN quiz_history q ON u.id=q.user_id
      AND q.created_at >= datetime('now','-30 days')
      GROUP BY u.id ORDER BY period_xp DESC LIMIT 20`;
  } else {
    sql = `SELECT id,name,avatar,level,xp as period_xp,total_quizzes as quizzes
      FROM users ORDER BY xp DESC LIMIT 20`;
  }
  const leaders = db.prepare(sql).all();
  res.json({ leaders });
});

module.exports = router;
