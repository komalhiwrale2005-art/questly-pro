const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

const DB_DIR = path.join(__dirname);
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DB_DIR, 'questly.db'));
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    firebase_uid TEXT UNIQUE,
    name        TEXT NOT NULL,
    email       TEXT UNIQUE NOT NULL,
    password    TEXT,
    avatar      TEXT DEFAULT 'default',
    xp          INTEGER DEFAULT 0,
    level       INTEGER DEFAULT 1,
    streak      INTEGER DEFAULT 0,
    last_quiz_date TEXT,
    total_quizzes   INTEGER DEFAULT 0,
    correct_answers INTEGER DEFAULT 0,
    total_questions INTEGER DEFAULT 0,
    badges      TEXT DEFAULT '[]',
    bookmarks   TEXT DEFAULT '[]',
    theme       TEXT DEFAULT 'dark',
    role        TEXT DEFAULT 'user',
    otp         TEXT,
    otp_expires INTEGER,
    created_at  TEXT DEFAULT (datetime('now')),
    updated_at  TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS quiz_history (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topic       TEXT NOT NULL,
    category    TEXT NOT NULL,
    score       INTEGER NOT NULL,
    total       INTEGER NOT NULL,
    time_taken  INTEGER NOT NULL,
    xp_earned   INTEGER DEFAULT 0,
    questions   TEXT NOT NULL,
    created_at  TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS quizzes (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT NOT NULL,
    description TEXT,
    category    TEXT NOT NULL,
    difficulty  TEXT DEFAULT 'medium',
    questions   TEXT NOT NULL,
    thumbnail   TEXT,
    plays       INTEGER DEFAULT 0,
    featured    BOOLEAN DEFAULT 0,
    daily       BOOLEAN DEFAULT 0,
    created_by  INTEGER REFERENCES users(id),
    created_at  TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS bookmarks (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    question    TEXT NOT NULL,
    answer      TEXT NOT NULL,
    topic       TEXT,
    created_at  TEXT DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_quiz_history_user ON quiz_history(user_id);
  CREATE INDEX IF NOT EXISTS idx_quizzes_category  ON quizzes(category);
  CREATE INDEX IF NOT EXISTS idx_bookmarks_user    ON bookmarks(user_id);
`);

const count = db.prepare('SELECT COUNT(*) as c FROM quizzes').get();
if (count.c === 0) {
  const sampleQuizzes = [
    { title:'JavaScript Fundamentals', description:'Test your core JS knowledge', category:'Programming', difficulty:'medium', featured:1, daily:0,
      questions:JSON.stringify([
        {type:'mcq',question:'What does `typeof null` return?',options:['"null"','"object"','"undefined"','"boolean"'],answer:1,explanation:'typeof null is a famous JS quirk - it returns "object" due to legacy reasons.'},
        {type:'truefalse',question:'`===` checks both value and type in JavaScript.',options:['True','False'],answer:0,explanation:'Strict equality checks both value AND type.'},
        {type:'mcq',question:'Which method removes the last element of an array?',options:['shift()','pop()','splice()','slice()'],answer:1,explanation:'pop() removes and returns the last element.'},
        {type:'mcq',question:'What is a closure?',options:['A loop construct','A function with access to its outer scope','An async pattern','A CSS technique'],answer:1,explanation:'A closure retains access to its lexical scope.'},
        {type:'truefalse',question:'`let` variables are block-scoped.',options:['True','False'],answer:0,explanation:'let and const are block-scoped unlike var.'}
      ])},
    { title:'World Geography', description:'Countries, capitals & landmarks', category:'General Knowledge', difficulty:'easy', featured:1, daily:1,
      questions:JSON.stringify([
        {type:'mcq',question:'What is the capital of Australia?',options:['Sydney','Melbourne','Canberra','Brisbane'],answer:2,explanation:'Canberra was chosen as a compromise between Sydney and Melbourne.'},
        {type:'mcq',question:'Which is the longest river in the world?',options:['Amazon','Nile','Yangtze','Mississippi'],answer:1,explanation:'The Nile stretches ~6,650 km.'},
        {type:'truefalse',question:'Russia is the largest country by area.',options:['True','False'],answer:0,explanation:'Russia covers ~17.1 million km^2.'},
        {type:'mcq',question:'Mount Everest is located in which mountain range?',options:['Andes','Alps','Himalayas','Rockies'],answer:2,explanation:'Everest sits on the Nepal-Tibet border in the Himalayas.'},
        {type:'mcq',question:'How many continents are there?',options:['5','6','7','8'],answer:2,explanation:'7 continents: Africa, Antarctica, Asia, Australia, Europe, North America, South America.'}
      ])},
    { title:'Basic Mathematics', description:'Arithmetic, algebra & reasoning', category:'Mathematics', difficulty:'easy', featured:0, daily:0,
      questions:JSON.stringify([
        {type:'mcq',question:'What is 15% of 200?',options:['20','25','30','35'],answer:2,explanation:'15/100 x 200 = 30.'},
        {type:'truefalse',question:'Pi is approximately 3.14159.',options:['True','False'],answer:0,explanation:'pi is about 3.14159265...'},
        {type:'mcq',question:'What is the square root of 144?',options:['11','12','13','14'],answer:1,explanation:'12 x 12 = 144.'},
        {type:'mcq',question:'Solve: 2x + 6 = 14. What is x?',options:['3','4','5','6'],answer:1,explanation:'2x = 8, so x = 4.'}
      ])}
  ];
  const insert = db.prepare('INSERT INTO quizzes (title,description,category,difficulty,featured,daily,questions) VALUES (?,?,?,?,?,?,?)');
  sampleQuizzes.forEach(q => insert.run(q.title,q.description,q.category,q.difficulty,q.featured,q.daily,q.questions));
}

module.exports = db;