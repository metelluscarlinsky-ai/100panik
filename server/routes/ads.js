const express = require('express');
const db = require('../models/db');
const { requireCustomer } = require('../middleware/customer-auth');
const router = express.Router();
const jwt = require('jsonwebtoken');
const SECRET = require('../middleware/secret') + '_customer';

function getCustomerId(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const decoded = jwt.verify(authHeader.split(' ')[1], SECRET);
      return decoded.id;
    } catch (err) { return null; }
  }
  return null;
}

router.get('/', async (req, res) => {
  try {
    const customerId = getCustomerId(req);
    // Story yo sòti sèlman ak ?stories=1, epi yo dire 24è
    const storyRule = req.query.stories === '1'
      ? "(position IS DISTINCT FROM 'story' OR created_at > NOW() - INTERVAL '24 hours')"
      : "position IS DISTINCT FROM 'story'";
    const rows = await db.all(`SELECT * FROM ads WHERE active = 1 AND ${storyRule} ORDER BY sort_order ASC, created_at DESC`);
    let likedIds = [];
    let archivedIds = [];
    if (customerId) {
      const likes = await db.all('SELECT ad_id FROM ad_likes WHERE customer_id = $1', [customerId]);
      likedIds = likes.map(l => l.ad_id);
      const archives = await db.all('SELECT ad_id FROM ad_archives WHERE customer_id = $1', [customerId]);
      archivedIds = archives.map(a => a.ad_id);
    }
    res.json(rows.map(ad => ({
      ...ad,
      hasLiked: likedIds.includes(ad.id),
      hasArchived: archivedIds.includes(ad.id)
    })));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:id', async (req, res) => {
  try {
    const ad = await db.get('SELECT * FROM ads WHERE id = $1', [req.params.id]);
    if (!ad) return res.status(404).json({ error: 'Not found' });
    const customerId = getCustomerId(req);
    let hasLiked = false;
    let hasArchived = false;
    if (customerId) {
      const like = await db.get('SELECT id FROM ad_likes WHERE ad_id = $1 AND customer_id = $2', [ad.id, customerId]);
      if (like) hasLiked = true;
      const archive = await db.get('SELECT id FROM ad_archives WHERE ad_id = $1 AND customer_id = $2', [ad.id, customerId]);
      if (archive) hasArchived = true;
    }
    res.json({ ...ad, hasLiked, hasArchived });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:id/view', async (req, res) => {
  try {
    await db.run('UPDATE ads SET views = COALESCE(views, 0) + 1 WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:id/like', requireCustomer, async (req, res) => {
  try {
    const existing = await db.get('SELECT id FROM ad_likes WHERE ad_id = $1 AND customer_id = $2', [req.params.id, req.customer.id]);
    if (existing) {
      await db.run('DELETE FROM ad_likes WHERE id = $1', [existing.id]);
      await db.run('UPDATE ads SET likes = GREATEST(COALESCE(likes, 0) - 1, 0) WHERE id = $1', [req.params.id]);
      const ad = await db.get('SELECT likes FROM ads WHERE id = $1', [req.params.id]);
      res.json({ success: true, liked: false, likes: ad.likes });
    } else {
      await db.run('INSERT INTO ad_likes (ad_id, customer_id) VALUES ($1, $2)', [req.params.id, req.customer.id]);
      await db.run('UPDATE ads SET likes = COALESCE(likes, 0) + 1 WHERE id = $1', [req.params.id]);
      const ad = await db.get('SELECT likes FROM ads WHERE id = $1', [req.params.id]);
      res.json({ success: true, liked: true, likes: ad.likes });
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:id/archive', requireCustomer, async (req, res) => {
  try {
    const existing = await db.get('SELECT id FROM ad_archives WHERE ad_id = $1 AND customer_id = $2', [req.params.id, req.customer.id]);
    if (existing) {
      await db.run('DELETE FROM ad_archives WHERE id = $1', [existing.id]);
      res.json({ success: true, archived: false });
    } else {
      await db.run('INSERT INTO ad_archives (ad_id, customer_id) VALUES ($1, $2)', [req.params.id, req.customer.id]);
      res.json({ success: true, archived: true });
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:id/comments', async (req, res) => {
  try {
    const rows = await db.all('SELECT * FROM ad_comments WHERE ad_id = $1 ORDER BY created_at DESC', [req.params.id]);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:id/comments', requireCustomer, async (req, res) => {
  try {
    const { comment } = req.body;
    const text = String(comment || '').trim().slice(0, 500);
    if (!text) return res.status(400).json({ error: 'Comment required' });
    const customer = await db.get('SELECT full_name FROM customers WHERE id = $1', [req.customer.id]);
    await db.run(
      'INSERT INTO ad_comments (ad_id, customer_id, user_name, comment) VALUES ($1, $2, $3, $4)',
      [req.params.id, req.customer.id, customer.full_name, text]
    );
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/comments/:commentId', requireCustomer, async (req, res) => {
  try {
    const comment = await db.get('SELECT * FROM ad_comments WHERE id = $1', [req.params.commentId]);
    if (!comment) return res.status(404).json({ error: 'Comment not found' });
    if (comment.customer_id !== req.customer.id) return res.status(403).json({ error: 'Unauthorized' });
    await db.run('DELETE FROM ad_comments WHERE id = $1', [req.params.commentId]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
