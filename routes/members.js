const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const router = express.Router();

router.get('/', authenticateToken, async (req, res) => {
  const search = req.query.search || '';
  const members = await db.asyncAll(
    `SELECT id, name, member_id, email, role, created_at FROM users WHERE (name LIKE ? OR member_id LIKE ? OR email LIKE ?) AND role != 'admin' ORDER BY created_at DESC`,
    [`%${search}%`, `%${search}%`, `%${search}%`]
  );
  res.json(members);
});

router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  const { name, member_id, email, password } = req.body;
  if (!name || !member_id || !email) return res.status(400).json({ error: 'Name, Member ID, and Email are required.' });
  const existing = await db.asyncGet('SELECT id FROM users WHERE email = ? OR member_id = ?', [email, member_id]);
  if (existing) return res.status(409).json({ error: 'Email or Member ID already exists.' });
  const hash = bcrypt.hashSync(password || member_id, 10);
  await db.asyncRun('INSERT INTO users (name, member_id, email, password, role) VALUES (?, ?, ?, ?, ?)', [name, member_id, email, hash, 'student']);
  res.json({ message: `Member added. Default password: ${password || member_id}` });
});

router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  const { name, member_id, email } = req.body;
  await db.asyncRun('UPDATE users SET name=?, member_id=?, email=? WHERE id=?', [name, member_id, email, req.params.id]);
  res.json({ message: 'Member updated.' });
});

router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  const active = await db.asyncGet("SELECT id FROM issues WHERE member_id=? AND status='issued'", [req.params.id]);
  if (active) return res.status(400).json({ error: 'Member has books currently issued.' });
  await db.asyncRun('DELETE FROM users WHERE id = ? AND role != ?', [req.params.id, 'admin']);
  res.json({ message: 'Member removed.' });
});

module.exports = router;
