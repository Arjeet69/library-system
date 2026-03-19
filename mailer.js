const nodemailer = require('nodemailer');
const db = require('./database');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER || '',
    pass: process.env.EMAIL_PASS || ''
  }
});

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

async function sendDueDateReminders() {
  const today = new Date();
  for (const daysAhead of [1, 2]) {
    const targetDate = new Date(today);
    targetDate.setDate(today.getDate() + daysAhead);
    const target = targetDate.toISOString().split('T')[0];
    const dueIssues = await db.asyncAll(
      `SELECT i.id, i.due_date, u.name, u.email, b.title, b.author
       FROM issues i JOIN users u ON i.member_id = u.id JOIN books b ON i.book_id = b.id
       WHERE i.due_date = ? AND i.status = 'issued'`, [target]
    );
    for (const issue of dueIssues) {
      try {
        await transporter.sendMail({
          from: `"Library Management" <${process.env.EMAIL_USER}>`,
          to: issue.email,
          subject: `📚 Book Due ${daysAhead === 1 ? 'Tomorrow' : 'in 2 Days'} — ${issue.title}`,
          html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto">
            <div style="background:#1a2744;padding:24px;border-radius:10px 10px 0 0;text-align:center">
              <h1 style="color:#fff;margin:0">📚 Library Reminder</h1></div>
            <div style="background:#fff;padding:28px;border:1px solid #e0e0e0;border-radius:0 0 10px 10px">
              <p>Dear <strong>${issue.name}</strong>,</p>
              <p>The book below is due <strong>${daysAhead === 1 ? 'tomorrow' : 'in 2 days'}</strong>:</p>
              <div style="background:#f0f4ff;border-left:4px solid #3b7dd8;padding:16px;border-radius:6px;margin:20px 0">
                <p style="margin:0;font-size:18px;font-weight:bold">${issue.title}</p>
                <p style="margin:6px 0 0">by ${issue.author}</p>
                <p style="margin:8px 0 0;color:#e74c3c"><strong>Due: ${formatDate(issue.due_date)}</strong></p>
              </div>
              <p>Late returns are fined <strong>₹2 per day</strong>.</p>
            </div></div>`
        });
        console.log(`✉️ Reminder sent to ${issue.email}`);
      } catch (err) {
        console.error(`Failed to send to ${issue.email}:`, err.message);
      }
    }
  }
}

async function sendNewBookAlert(book) {
  const members = await db.asyncAll("SELECT email, name FROM users WHERE role = 'student'", []);
  for (const member of members) {
    try {
      await transporter.sendMail({
        from: `"Library Management" <${process.env.EMAIL_USER}>`,
        to: member.email,
        subject: `📖 New Book Added — ${book.title}`,
        html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto">
          <div style="background:#1a2744;padding:24px;border-radius:10px 10px 0 0;text-align:center">
            <h1 style="color:#fff;margin:0">📖 New Arrival</h1></div>
          <div style="background:#fff;padding:28px;border:1px solid #e0e0e0;border-radius:0 0 10px 10px">
            <p>Dear <strong>${member.name}</strong>, a new book has been added:</p>
            <div style="background:#f0fff4;border-left:4px solid #27ae60;padding:16px;border-radius:6px;margin:20px 0">
              <p style="margin:0;font-size:18px;font-weight:bold">${book.title}</p>
              <p style="margin:6px 0 0">by ${book.author}</p>
              <p style="margin:6px 0 0;color:#27ae60"><strong>Copies Available: ${book.quantity}</strong></p>
            </div>
          </div></div>`
      });
    } catch (err) {
      console.error(`Failed to send to ${member.email}:`, err.message);
    }
  }
  console.log(`📧 New book alert sent to ${members.length} members`);
}

module.exports = { sendDueDateReminders, sendNewBookAlert };
