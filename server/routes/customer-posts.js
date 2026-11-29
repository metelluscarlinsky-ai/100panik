const express = require('express');
const db = require('../models/db');
const { requireCustomer } = require('../middleware/customer-auth');
const { upload, uploadToSupabase } = require('../middleware/upload');
const router = express.Router();

// Jwenn tout pòs kliyan yo
router.get('/', async (req, res) => {
  try {
    const rows = await db.all(`
      SELECT p.*, c.full_name as user_name, c.id as customer_id 
      FROM customer_posts p 
      JOIN customers c ON p.customer_id = c.id 
      ORDER BY p.created_at DESC
    `);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Upload yon pòs nouvo (foto oswa videyo)
router.post('/', requireCustomer, upload.single('media'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    
    const url = await uploadToSupabase(req.file);
    const isVideo = req.file.mimetype.startsWith('video');
    
    await db.run(
      'INSERT INTO customer_posts (customer_id, media_url, type, caption) VALUES ($1, $2, $3, $4)',
      [req.customer.id, url, isVideo ? 'video' : 'image', req.body.caption || '']
    );
    res.json({ success: true, url });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Efase yon pòs (Sèlman si se pa w)
router.delete('/:id', requireCustomer, async (req, res) => {
  try {
    const post = await db.get('SELECT * FROM customer_posts WHERE id = $1', [req.params.id]);
    if (!post) return res.status(404).json({ error: 'Post not found' });
    if (post.customer_id !== req.customer.id) return res.status(403).json({ error: 'Unauthorized' });
    
    await db.run('DELETE FROM customer_posts WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
