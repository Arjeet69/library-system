# 📚 Library Management System

A full-stack Library Management System with AI book recommendations and automated email reminders.

**Developed by:** Kanishka (2025/20797) · Himakshi Purbia (2025/21345) · Aman Parmar (2025/20513) · Arjeet Kanojiya (2025/20869)

---

## 🚀 Quick Start (5 steps)

### Step 1 — Install Node.js
Download and install Node.js from https://nodejs.org (choose LTS version)

### Step 2 — Install dependencies
Open a terminal/command prompt in this folder and run:
```
npm install
```

### Step 3 — Configure environment
Copy `.env.example` to a new file called `.env`:
```
cp .env.example .env
```
Then open `.env` and fill in your email and API keys (see Configuration section below).

### Step 4 — Start the server
```
npm start
```

### Step 5 — Open the app
Go to http://localhost:3000 in your browser.

---

## 🔑 Default Admin Login
- **Email:** admin@library.com
- **Password:** admin123

---

## ⚙️ Configuration (.env file)

### Email Setup (Gmail)
1. Open your Google Account → Security → 2-Step Verification → App Passwords
2. Create an App Password for "Mail"
3. Paste the 16-digit password as `EMAIL_PASS` in `.env`
4. Set `EMAIL_USER` to your Gmail address

### AI Suggestions Setup
1. Go to https://console.anthropic.com/
2. Create an API key
3. Paste it as `ANTHROPIC_API_KEY` in `.env`

---

## 📋 Features

### Admin / Librarian
- Full dashboard with stats (total books, members, books on loan, overdue)
- Add, edit, remove books
- Add, edit, remove members
- Issue books to members (with limit enforcement)
- Process book returns (with automatic fine calculation)
- AI-powered book suggestions

### Students / Members
- Register and login
- Browse all books and their availability
- View currently borrowed books
- AI book suggestions based on their own history

### Automated Features
- ✉️ Email reminder sent **2 days** before due date
- ✉️ Email reminder sent **1 day** before due date
- 📧 New book arrival alert emailed to **all members** when admin adds a book
- ⏰ Cron job runs every day at **8:00 AM**

---

## 📏 Library Rules (enforced automatically)
- Maximum **5 books** per member at a time
- Loan period: **10 days** from issue date
- Fine: **₹2 per day** after due date

---

## 🗂️ Project Structure
```
library-system/
├── server.js           # Main server
├── database.js         # SQLite database setup
├── mailer.js           # Email service
├── routes/
│   ├── auth.js         # Login & register
│   ├── books.js        # Book management
│   ├── members.js      # Member management
│   ├── issues.js       # Issue & return
│   └── ai.js           # AI recommendations
├── middleware/
│   └── auth.js         # JWT authentication
├── public/
│   ├── index.html      # Main HTML
│   ├── css/style.css   # All styles
│   └── js/app.js       # All frontend logic
├── .env.example        # Environment template
└── package.json
```

---

## 🛠️ Tech Stack
- **Backend:** Node.js + Express
- **Database:** SQLite (via better-sqlite3) — no setup needed, just a file
- **Auth:** JWT (JSON Web Tokens)
- **Emails:** Nodemailer + Gmail SMTP
- **Scheduler:** node-cron (runs daily at 8 AM)
- **AI:** Anthropic Claude API
- **Frontend:** Vanilla HTML + CSS + JavaScript
