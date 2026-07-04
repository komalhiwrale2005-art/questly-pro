const router = require('express').Router();
const db = require('../db/database');
const { requireAuth } = require('../middleware/auth');

const BADGE_RULES = [
  { id:'first_quiz',  label:'First Quiz!',    icon:'🎯', condition: u => u.total_quizzes >= 1 },
  { id:'streak_3',    label:'On Fire!',        icon:'🔥', condition: u => u.streak >= 3 },
  { id:'streak_7',    label:'Week Warrior',    icon:'⚡', condition: u => u.streak >= 7 },
  { id:'perfect',     label:'Perfectionist',   icon:'💎', condition: u => false }, // granted per quiz
  { id:'quiz_10',     label:'Quiz Addict',     icon:'🏆', condition: u => u.total_quizzes >= 10 },
  { id:'quiz_50',     label:'Scholar',         icon:'📚', condition: u => u.total_quizzes >= 50 },
  { id:'level_5',     label:'Level 5',         icon:'⭐', condition: u => u.level >= 5 },
];

function calcXP(score, total, timeTaken) {
  const accuracy = score / total;
  const base = score * 10;
  const speedBonus = Math.max(0, 30 - Math.floor(timeTaken / 1000)) * 2;
  const accuracyBonus = accuracy === 1 ? 50 : accuracy >= 0.8 ? 25 : 0;
  return base + speedBonus + accuracyBonus;
}

function updateStreak(user) {
  const today = new Date().toISOString().split('T')[0];
  const last = user.last_quiz_date;
  if (last === today) return user.streak;
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  return last === yesterday ? user.streak + 1 : 1;
}

// AI-generate quiz questions
router.post('/generate', requireAuth, async (req, res) => {
  const { topic, category, difficulty = 'medium', count = 10 } = req.body;
  if (!topic) return res.status(400).json({ error: 'Topic required' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'AI not configured — add GEMINI_API_KEY to .env' });

  try {
    const fetch = require('node-fetch');
    const prompt = `Generate ${count} quiz questions about "${topic}" for a ${difficulty} difficulty quiz in the ${category || 'General Knowledge'} category.

Return ONLY valid JSON array with this exact structure (no markdown, no extra text):
[
  {
    "type": "mcq",
    "question": "Question text here?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "answer": 0,
    "explanation": "Brief explanation of the correct answer."
  }
]

Mix question types: mostly "mcq" (4 options), some "truefalse" (options: ["True","False"], answer 0 or 1).
Make questions educational, accurate, and engaging. Vary difficulty slightly within ${difficulty} range.`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      }
    );

    const data = await response.json();
    console.log('GEMINI RESPONSE:', JSON.stringify(data, null, 2));

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error('AI returned invalid format');
    const questions = JSON.parse(jsonMatch[0]);
    res.json({ questions, topic, category, difficulty });
  } catch (e) {
    res.status(500).json({ error: 'Failed to generate questions: ' + e.message });
  }
});

// Get all quizzes (with optional category/search filter)
router.get('/', (req, res) => {
  const { category, search, featured, daily } = req.query;
  let sql = 'SELECT id,title,description,category,difficulty,thumbnail,plays,featured,daily,created_at FROM quizzes WHERE 1=1';
  const params = [];
  if (category) { sql += ' AND category=?'; params.push(category); }
  if (search)   { sql += ' AND (title LIKE ? OR description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (featured) { sql += ' AND featured=1'; }
  if (daily)    { sql += ' AND daily=1'; }
  sql += ' ORDER BY plays DESC, created_at DESC LIMIT 50';
  const quizzes = db.prepare(sql).all(...params);
  res.json({ quizzes });
});

// Get single quiz with questions
router.get('/:id', (req, res) => {
  const quiz = db.prepare('SELECT * FROM quizzes WHERE id=?').get(req.params.id);
  if (!quiz) return res.status(404).json({ error: 'Quiz not found' });
  db.prepare('UPDATE quizzes SET plays=plays+1 WHERE id=?').run(quiz.id);
  quiz.questions = JSON.parse(quiz.questions);
  res.json({ quiz });
});

// Submit quiz result
router.post('/submit', requireAuth, (req, res) => {
  const { topic, category, score, total, timeTaken, questions, quizId, isPerfect } = req.body;
  const user = req.user;

  const xpEarned = calcXP(score, total, timeTaken || 0);
  const newXP = user.xp + xpEarned;
  const newLevel = Math.floor(newXP / 500) + 1;
  const newStreak = updateStreak(user);
  const today = new Date().toISOString().split('T')[0];

  // Check badges
  const currentBadges = JSON.parse(user.badges || '[]');
  const updatedUser = {
    ...user,
    xp: newXP, level: newLevel, streak: newStreak,
    total_quizzes: user.total_quizzes + 1,
    correct_answers: user.correct_answers + score,
    total_questions: user.total_questions + total
  };
  const newBadges = [...currentBadges];
  BADGE_RULES.forEach(rule => {
    if (!newBadges.find(b => b.id === rule.id) && rule.condition(updatedUser)) {
      newBadges.push({ id: rule.id, label: rule.label, icon: rule.icon, earned: new Date().toISOString() });
    }
  });
  if (isPerfect && !newBadges.find(b => b.id === 'perfect')) {
    newBadges.push({ id:'perfect', label:'Perfectionist', icon:'💎', earned: new Date().toISOString() });
  }

  db.prepare(`UPDATE users SET xp=?,level=?,streak=?,last_quiz_date=?,total_quizzes=total_quizzes+1,
    correct_answers=correct_answers+?,total_questions=total_questions+?,badges=?,updated_at=datetime('now') WHERE id=?`)
    .run(newXP, newLevel, newStreak, today, score, total, JSON.stringify(newBadges), user.id);

  db.prepare('INSERT INTO quiz_history (user_id,topic,category,score,total,time_taken,xp_earned,questions) VALUES (?,?,?,?,?,?,?,?)')
    .run(user.id, topic || 'Custom', category || 'General', score, total, timeTaken || 0, xpEarned, JSON.stringify(questions || []));

  res.json({
    success: true,
    xpEarned,
    newXP,
    newLevel,
    newStreak,
    newBadges: newBadges.filter(b => !currentBadges.find(old => old.id === b.id)),
    levelUp: newLevel > user.level
  });
});

// Quiz history
router.get('/history/me', requireAuth, (req, res) => {
  const history = db.prepare('SELECT id,topic,category,score,total,time_taken,xp_earned,created_at FROM quiz_history WHERE user_id=? ORDER BY created_at DESC LIMIT 30').all(req.user.id);
  res.json({ history });
});

// Bookmarks
router.post('/bookmark', requireAuth, (req, res) => {
  const { question, answer, topic } = req.body;
  db.prepare('INSERT INTO bookmarks (user_id,question,answer,topic) VALUES (?,?,?,?)').run(req.user.id, question, answer, topic);
  res.json({ success: true });
});

router.get('/bookmarks/me', requireAuth, (req, res) => {
  const bookmarks = db.prepare('SELECT * FROM bookmarks WHERE user_id=? ORDER BY created_at DESC').all(req.user.id);
  res.json({ bookmarks });
});

router.delete('/bookmark/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM bookmarks WHERE id=? AND user_id=?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

module.exports = router;
