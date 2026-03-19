const express = require('express');
const db = require('../database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const router = express.Router();

const BORROW_LIMIT = 5;
const LOAN_DAYS = 10;
const FINE_PER_DAY = 2;

function getIST() {
  return new Date(new Date().getTime() + 5.5 * 60 * 60 * 1000).toISOString().split('T')[0];
}

router.get('/active', authenticateToken, async (req, res) => {
  const issues = await db.asyncAll(
    `SELECT i.*, b.title, b.author, u.name as member_name, u.member_id as member_code
     FROM issues i JOIN books b ON i.book_id = b.id JOIN users u ON i.member_id = u.id
     WHERE i.status = 'issued' ORDER BY i.due_date ASC`, []
  );
  const today = getIST();
  issues.forEach(issue => {
    if (issue.due_date < today) {
      const days = Math.ceil((new Date(today) - new Date(issue.due_date)) / (1000 * 60 * 60 * 24));
      issue.current_fine = days * FINE_PER_DAY;
    } else {
      issue.current_fine = 0;
    }
  });
  res.json(issues);
});

router.post('/issue', authenticateToken, requireAdmin, async (req, res) => {
  const { book_id, member_id } = req.body;
  if (!book_id || !member_id) return res.status(400).json({ error: 'Book and member required.' });
  const book = await db.asyncGet('SELECT * FROM books WHERE id = ?', [book_id]);
  if (!book) return res.status(404).json({ error: 'Book not found.' });
  if (book.available <= 0) return res.status(400).json({ error: 'No copies available.' });
  const activeCount = await db.asyncGet("SELECT COUNT(*) as cnt FROM issues WHERE member_id=? AND status='issued'", [member_id]);
  if (activeCount.cnt >= BORROW_LIMIT) return res.status(400).json({ error: `Member has reached the limit of ${BORROW_LIMIT} books.` });
  const alreadyIssued = await db.asyncGet("SELECT id FROM issues WHERE book_id=? AND member_id=? AND status='issued'", [book_id, member_id]);
  if (alreadyIssued) return res.status(400).json({ error: 'Member already has this book.' });
  const today = getIST();
  const dueDate = new Date(new Date().getTime() + 5.5 * 60 * 60 * 1000);
  dueDate.setDate(dueDate.getDate() + LOAN_DAYS);
  const due = dueDate.toISOString().split('T')[0];
  await db.asyncRun('INSERT INTO issues (book_id, member_id, issue_date, due_date) VALUES (?, ?, ?, ?)', [book_id, member_id, today, due]);
  await db.asyncRun('UPDATE books SET available = available - 1 WHERE id = ?', [book_id]);
  res.json({ message: `Book issued successfully. Due date: ${due}` });
});

router.post('/return/:id', authenticateToken, requireAdmin, async (req, res) => {
  const issue = await db.asyncGet("SELECT * FROM issues WHERE id=? AND status='issued'", [req.params.id]);
  if (!issue) return res.status(404).json({ error: 'Issue record not found.' });
  const today = getIST();
  let fine = 0;
  if (today > issue.due_date) {
    const days = Math.ceil((new Date(today) - new Date(issue.due_date)) / (1000 * 60 * 60 * 24));
    fine = days * FINE_PER_DAY;
  }
  await db.asyncRun("UPDATE issues SET status='returned', return_date=?, fine_amount=?, fine_paid=1 WHERE id=?", [today, fine, req.params.id]);
  await db.asyncRun('UPDATE books SET available = available + 1 WHERE id = ?', [issue.book_id]);
  res.json({ message: 'Book returned successfully.', fine_amount: fine });
});

router.get('/myhistory', authenticateToken, async (req, res) => {
  const userId = req.user.id;
  const history = await db.asyncAll(
    `SELECT i.*, b.title, b.author FROM issues i
     JOIN books b ON i.book_id = b.id
     WHERE i.member_id = ? ORDER BY i.issue_date DESC`, [userId]
  );
  res.json(history);
});

router.get('/stats', authenticateToken, async (req, res) => {
  const today = getIST();
  const totalBooksRow = await db.asyncGet('SELECT SUM(quantity) as total FROM books', []);
  const totalBooks = totalBooksRow.total || 0;
  const totalMembersRow = await db.asyncGet("SELECT COUNT(*) as total FROM users WHERE role='student'", []);
  const booksOnLoanRow = await db.asyncGet("SELECT COUNT(*) as total FROM issues WHERE status='issued'", []);
  const overdueRow = await db.asyncGet(`SELECT COUNT(*) as total FROM issues WHERE status='issued' AND due_date < '${today}'`, []);
  const history = await db.asyncAll(
    `SELECT i.*, b.title, u.name as member_name FROM issues i
     JOIN books b ON i.book_id = b.id JOIN users u ON i.member_id = u.id
     ORDER BY i.issue_date DESC LIMIT 10`, []
  );
  res.json({
    totalBooks,
    totalMembers: totalMembersRow.total,
    booksOnLoan: booksOnLoanRow.total,
    overdueBooks: overdueRow.total,
    history
  });
});

module.exports = router;
