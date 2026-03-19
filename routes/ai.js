require('dotenv').config();
const express = require('express');
const https = require('https');
const db = require('../database');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

function callGroq(prompt) {
  return new Promise((resolve, reject) => {
    const apiKey = process.env.GROQ_API_KEY;
    const body = JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 1024
    });

    const options = {
      hostname: 'api.groq.com',
      path: '/openai/v1/chat/completions',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'Content-Length': Buffer.byteLength(body)
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed.error) reject(new Error(parsed.error.message));
          else resolve(parsed.choices[0].message.content);
        } catch (e) {
          reject(new Error('Failed to parse AI response'));
        }
      });
    });

    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

router.post('/suggest', authenticateToken, async (req, res) => {
  const userId = req.user.id;
  try {
    // Get student's borrowing history
    const history = await db.asyncAll(
      `SELECT b.title, b.author, b.category FROM issues i JOIN books b ON i.book_id = b.id
       WHERE i.member_id = ? ORDER BY i.issue_date DESC LIMIT 10`, [userId]
    );

    // Get books the student has NEVER borrowed
    const borrowedTitles = history.map(b => b.title.toLowerCase());
    const allAvailable = await db.asyncAll(`SELECT title, author, category FROM books WHERE available > 0`, []);
    const notYetRead = allAvailable.filter(b => !borrowedTitles.includes(b.title.toLowerCase()));

    if (allAvailable.length === 0) return res.json({ suggestions: 'No books are currently available in the library.' });
    if (notYetRead.length === 0) return res.json({ suggestions: 'You have already borrowed all available books in the library! Please check back when new books are added.' });

    const historyText = history.length > 0
      ? history.map(b => `"${b.title}" by ${b.author} (${b.category || 'General'})`).join(', ')
      : 'No borrowing history yet';

    const booksText = notYetRead.map(b => `"${b.title}" by ${b.author} (${b.category || 'General'})`).join('\n');

    const prompt = `You are a helpful library assistant. A student has already read these books: ${historyText}.

The following books are currently available in the library that the student has NOT yet read:
${booksText}

Based on the student's reading interests shown in their history, suggest 3-5 books from the available list above that they would enjoy. Only suggest books from the list above. For each book give a brief friendly reason why it matches their interests. Format as short readable paragraphs.`;

    const suggestions = await callGroq(prompt);
    res.json({ suggestions });
  } catch (err) {
    console.error('AI Error:', err.message);
    res.status(500).json({ error: 'AI suggestions unavailable: ' + err.message });
  }
});

module.exports = router;
