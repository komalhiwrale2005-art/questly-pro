# ⚡ Questly — Premium Quiz App

A full-stack, production-ready AI-powered quiz platform with Firebase auth, leaderboards, PDF export, and more.

---

## 📁 Project Structure

```
questly-pro/
├── server.js              ← Express entry point
├── package.json           ← Dependencies
├── .env.example           ← Environment variables template
├── db/
│   └── database.js        ← SQLite setup + seed data
├── middleware/
│   └── auth.js            ← Session auth middleware
├── routes/
│   ├── auth.js            ← Login, register, Google, OTP
│   ├── quiz.js            ← Quiz CRUD, AI generate, submit, bookmarks
│   ├── leaderboard.js     ← Global + period leaderboards
│   ├── user.js            ← Profile, stats
│   ├── admin.js           ← Admin panel API
│   └── pdf.js             ← PDF result export
└── public/
    ├── index.html         ← Single-page app shell
    ├── css/
    │   └── app.css        ← Full premium stylesheet
    └── js/
        └── app.js         ← All frontend logic
```

---

## 🚀 Quick Start (Local)

### 1. Install Node.js
Download from https://nodejs.org — version 18 or higher.

### 2. Install dependencies
```bash
cd questly-pro
npm install
```

### 3. Set up environment variables
```bash
cp .env.example .env
```
Open `.env` and fill in:
- `SESSION_SECRET` — any long random string (e.g. run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
- `ANTHROPIC_API_KEY` — from https://console.anthropic.com
- Firebase values (optional — needed for Google Sign-In)

### 4. Run the app
```bash
# Development (auto-restart on changes)
npm run dev

# Production
npm start
```

Open http://localhost:3000

### 5. Create your first admin account
1. Register a normal account through the UI
2. Open a terminal and run:
```bash
node -e "
const db = require('./db/database');
db.prepare(\"UPDATE users SET role='admin' WHERE email=?\").run('YOUR_EMAIL');
console.log('Done');
"
```

---

## 🔥 Firebase Setup (Google Sign-In + OTP)

1. Go to https://console.firebase.google.com
2. Create a project → Add a Web App
3. Enable Authentication → Sign-in methods → Google
4. Copy your config values into `.env`
5. Add your domain to Firebase Authorized Domains

---

## 🌐 Deploy to a Server (VPS / DigitalOcean / Render)

### Option A — Render.com (Free tier, easiest)
1. Push code to GitHub
2. Go to https://render.com → New Web Service
3. Connect repo, set Build Command: `npm install`, Start Command: `npm start`
4. Add environment variables in the Render dashboard
5. Done — live URL provided instantly

### Option B — VPS (Ubuntu)
```bash
# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install PM2 (process manager)
npm install -g pm2

# Clone/upload your project, then:
cd questly-pro
npm install
cp .env.example .env
nano .env   # fill in your values

# Start with PM2
pm2 start server.js --name questly
pm2 save
pm2 startup

# Install nginx as reverse proxy
sudo apt install nginx
sudo nano /etc/nginx/sites-available/questly
```

Nginx config:
```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/questly /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# Free SSL with Certbot
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
```

### Option C — Railway.app
1. Install Railway CLI: `npm install -g @railway/cli`
2. `railway login && railway init && railway up`
3. Set env vars: `railway variables set ANTHROPIC_API_KEY=sk-...`

---

## 📱 Android APK (Progressive Web App)

Questly is a PWA — users can install it from Chrome:
1. Open the site in Chrome on Android
2. Tap the browser menu → "Add to Home Screen"
3. It installs like a native app with offline support

For a true APK, use **Bubblewrap** (Google's PWA-to-APK tool):
```bash
npm install -g @bubblewrap/cli
bubblewrap init --manifest https://yourdomain.com/manifest.json
bubblewrap build
```

---

## ⚙️ Environment Variables Reference

| Variable | Required | Description |
|----------|----------|-------------|
| `PORT` | No | Server port (default 3000) |
| `SESSION_SECRET` | **Yes** | Long random string for sessions |
| `ANTHROPIC_API_KEY` | **Yes** | For AI quiz generation |
| `FIREBASE_API_KEY` | Optional | For Google Sign-In |
| `FIREBASE_AUTH_DOMAIN` | Optional | Firebase auth domain |
| `FIREBASE_PROJECT_ID` | Optional | Firebase project ID |
| `GOOGLE_CLIENT_ID` | Optional | For Google OAuth |

---

## 🎮 Features

- ✅ Email / Password authentication
- ✅ Google Sign-In (Firebase)
- ✅ OTP login via email
- ✅ AI quiz generation (Claude AI)
- ✅ Pre-built quiz library with categories
- ✅ Countdown timer per question
- ✅ Instant answer feedback + explanations
- ✅ Global leaderboard (all-time, weekly, monthly)
- ✅ XP system, levels, streaks, badges
- ✅ PDF export of quiz results
- ✅ Bookmark questions
- ✅ Progress charts and history
- ✅ Dark mode / Light mode
- ✅ Admin panel (manage quizzes & users)
- ✅ Offline detection
- ✅ Responsive — mobile, tablet, desktop
- ✅ SQLite database (zero config)

---

## 🔒 Security Notes

- Sessions stored server-side in SQLite (not cookies)
- Passwords hashed with bcrypt (12 rounds)
- Rate limiting on auth routes (20 req / 15 min)
- Helmet.js HTTP security headers
- Input validation on all endpoints
- SQL injection protected via prepared statements

---

## 📞 Support

Open an issue or check the code — every file is well-commented.
