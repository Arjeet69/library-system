const express = require('express');
const db = require('../database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { sendNewBookAlert } = require('../mailer');
const router = express.Router();

router.get('/', authenticateToken, async (req, res) => {
  const search = req.query.search || '';
  const books = await db.asyncAll(
    `SELECT * FROM books WHERE title LIKE ? OR author LIKE ? OR category LIKE ? ORDER BY created_at DESC`,
    [`%${search}%`, `%${search}%`, `%${search}%`]
  );
  res.json(books);
});

router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  const { title, author, isbn, category, quantity } = req.body;
  if (!title || !author) return res.status(400).json({ error: 'Title and author are required.' });
  const qty = parseInt(quantity) || 1;
  try {
    const result = await db.asyncRun(
      `INSERT INTO books (title, author, isbn, category, quantity, available) VALUES (?, ?, ?, ?, ?, ?)`,
      [title, author, isbn || '', category || '', qty, qty]
    );
    const newBook = await db.asyncGet('SELECT * FROM books WHERE id = ?', [result.lastID]);
    sendNewBookAlert(newBook).catch(console.error);
    res.json({ message: 'Book added successfully.', book: newBook });
  } catch (err) {
    res.status(500).json({ error: 'Failed to add book.' });
  }
});

router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  const { title, author, isbn, category, quantity } = req.body;
  const book = await db.asyncGet('SELECT * FROM books WHERE id = ?', [req.params.id]);
  if (!book) return res.status(404).json({ error: 'Book not found.' });
  const qty = parseInt(quantity) || book.quantity;
  const borrowed = book.quantity - book.available;
  const newAvailable = Math.max(0, qty - borrowed);
  await db.asyncRun(
    `UPDATE books SET title=?, author=?, isbn=?, category=?, quantity=?, available=? WHERE id=?`,
    [title || book.title, author || book.author, isbn || book.isbn, category || book.category, qty, newAvailable, req.params.id]
  );
  res.json({ message: 'Book updated successfully.' });
});

router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  const book = await db.asyncGet('SELECT * FROM books WHERE id = ?', [req.params.id]);
  if (!book) return res.status(404).json({ error: 'Book not found.' });
  const activeIssue = await db.asyncGet("SELECT id FROM issues WHERE book_id=? AND status='issued'", [req.params.id]);
  if (activeIssue) return res.status(400).json({ error: 'Cannot delete: book is currently issued.' });
  await db.asyncRun('DELETE FROM books WHERE id = ?', [req.params.id]);
  res.json({ message: 'Book removed successfully.' });
});

module.exports = router;
