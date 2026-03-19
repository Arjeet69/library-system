const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../database');
const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'library_secret_key_2025';

router.post('/register', async (req, res) => {
  const { name, member_id, email, password } = req.body;
  if (!name || !member_id || !email || !password)
    return res.status(400).json({ error: 'All fields are required.' });
  try {
    const existing = await db.asyncGet('SELECT id FROM users WHERE email = ? OR member_id = ?', [email, member_id]);
    if (existing) return res.status(409).json({ error: 'Email or Member ID already registered.' });
    const hash = bcrypt.hashSync(password, 10);
    await db.asyncRun('INSERT INTO users (name, member_id, email, password, role) VALUES (?, ?, ?, ?, ?)', [name, member_id, email, hash, 'student']);
    res.json({ message: 'Registered successfully. You can now login.' });
  } catch (err) {
    res.status(500).json({ error: 'Registration failed.' });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required.' });
  try {
    const user = await db.asyncGet('SELECT * FROM users WHERE email = ?', [email]);
    if (!user) return res.status(401).json({ error: 'Invalid credentials.' });
    const valid = bcrypt.compareSync(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials.' });
    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email, role: user.role, member_id: user.member_id },
      JWT_SECRET, { expiresIn: '24h' }
    );
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, member_id: user.member_id } });
  } catch (err) {
    res.status(500).json({ error: 'Login failed.' });
  }
});

// Change password
router.post('/change-password', async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Not authenticated.' });
  try {
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, JWT_SECRET);
    const { currentPassword, newPassword } = req.body;
    const user = await db.asyncGet('SELECT * FROM users WHERE id = ?', [decoded.id]);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    const valid = bcrypt.compareSync(currentPassword, user.password);
    if (!valid) return res.status(401).json({ error: 'Current password is incorrect.' });
    const hash = bcrypt.hashSync(newPassword, 10);
    await db.asyncRun('UPDATE users SET password = ? WHERE id = ?', [hash, decoded.id]);
    res.json({ message: 'Password changed successfully.' });
  } catch (e) {
    res.status(500).json({ error: 'Failed to change password.' });
  }
});

module.exports = router;
