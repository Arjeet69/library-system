require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const cron = require('node-cron');
const db = require('./database');
const authRoutes = require('./routes/auth');
const bookRoutes = require('./routes/books');
const memberRoutes = require('./routes/members');
const issueRoutes = require('./routes/issues');
const aiRoutes = require('./routes/ai');
const { sendDueDateReminders, sendNewBookAlert } = require('./mailer');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/books', bookRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/issues', issueRoutes);
app.use('/api/ai', aiRoutes);

// Serve main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Cron job: run every day at 8:00 AM
cron.schedule('0 8 * * *', () => {
  console.log('Running daily due date reminder check...');
  sendDueDateReminders();
});

app.listen(PORT, () => {
  console.log(`\n🚀 Library Management System running at http://localhost:${PORT}`);
  console.log(`📚 Open your browser and go to http://localhost:${PORT}\n`);
});
