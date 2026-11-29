const express = require('express');
const db = require('../models/db');
const { requireAuth } = require('../middleware/auth');
const { upload, uploadToSupabase } = require('../middleware/upload');
const bcrypt = require('bcryptjs');

const router = express.Router();
router.use(requireAuth);

// ============ STATS ============
router.get('/stats', async (req, res) => {
  try {
    const totalProducts = (await db.get('SELECT COUNT(*)::int c FROM products')).c;
    const totalOrders = (await db.get('SELECT COUNT(*)::int c FROM orders')).c;
    const totalCustomers = (await db.get('SELECT COUNT(DISTINCT phone)::int c FROM orders')).c;
    const revenue = (await db.get("SELECT COALESCE(SUM(total),0) s FROM orders WHERE status != 'cancelled'")).s;
    res.json({ totalProducts, totalOrders, totalCustomers, revenue });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ============ PWODWI ============
router.get('/products', async (req, res) => {
  try {
    const rows = await db.all('SELECT * FROM products ORDER BY created_at DESC');
    res.json(rows.map(function(p) {
      return { ...p, sizes: JSON.parse(p.sizes || '[]'), colors: JSON.parse(p.colors || '[]'), images: JSON.parse(p.images || '[]') };
    }));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/products', async (req, res) => {
  try {
    const p = req.body || {};
    if (!p.name) return res.status(400).json({ error: 'Name required' });
    const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now().toString(36);
    const info = await db.run(
      `INSERT INTO products (name, slug, description, price, compare_price, category, sizes, colors, images, stock, featured, active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
      [p.name, slug, p.description || '', Number(p.price) || 0, Number(p.compare_price) || 0, p.category || 'general', JSON.stringify(p.sizes || []), JSON.stringify(p.colors || []), JSON.stringify(p.images || []), Number(p.stock) || 0, p.featured ? 1 : 0, p.active === false ? 0 : 1]
    );
    res.json({ id: info.lastInsertRowid, slug: slug });
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

router.put('/products/:id', async (req, res) => {
  try {
    const p = req.body || {};
    await db.run(
      `UPDATE products SET name=$1, description=$2, price=$3, compare_price=$4, category=$5, sizes=$6, colors=$7, images=$8, stock=$9, featured=$10, active=$11 WHERE id=$12`,
      [p.name, p.description || '', Number(p.price) || 0, Number(p.compare_price) || 0, p.category || 'general', JSON.stringify(p.sizes || []), JSON.stringify(p.colors || []), JSON.stringify(p.images || []), Number(p.stock) || 0, p.featured ? 1 : 0, p.active === false ? 0 : 1, req.params.id]
    );
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/products/:id', async (req, res) => {
  try { await db.run('DELETE FROM products WHERE id = $1', [req.params.id]); res.json({ success: true }); } catch (e) { res.status(500).json({ error: e.message }); }
});

// ============ UPLOAD ============
router.post('/upload', upload.array('images', 10), async (req, res) => {
  try {
    const files = req.files || [];
    if (files.length === 0) return res.json({ files: [] });
    const urls = [];
    for (let i = 0; i < files.length; i++) {
      const url = await uploadToSupabase(files[i]);
      urls.push(url);
    }
    res.json({ files: urls });
  } catch (e) { console.error('Upload error:', e); res.status(500).json({ error: e.message }); }
});

// ============ KOMAND ============
router.get('/orders', async (req, res) => {
  try { res.json(await db.all('SELECT * FROM orders ORDER BY created_at DESC')); } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/orders/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    await db.run('UPDATE orders SET status = $1 WHERE id = $2', [status, req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ============ KLIYAN ============
router.get('/registered-customers', async (req, res) => {
  try { res.json(await db.all('SELECT id, full_name, email, phone, created_at FROM customers ORDER BY created_at DESC')); } 
  catch (e) { res.status(500).json({ error: e.message }); }
});

// ============ ADS (PIBLISITE AK ESTATISTIK) ============
router.get('/ads', async (req, res) => {
  try {
    const ads = await db.all(`
      SELECT a.*,
      (SELECT COUNT(*)::int FROM ad_likes WHERE ad_id = a.id) as like_count,
      (SELECT COUNT(*)::int FROM ad_comments WHERE ad_id = a.id) as comment_count
      FROM ads a ORDER BY a.created_at DESC
    `);
    res.json(ads);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/ads', async (req, res) => {
  try {
    const b = req.body || {};
    if (!b.media_url) return res.status(400).json({ error: 'Media required' });
    const info = await db.run(
      `INSERT INTO ads (title, type, media_url, active) VALUES ($1,$2,$3,$4) RETURNING id`,
      [b.title || '', b.type || 'image', b.media_url, 1]
    );
    res.json({ id: info.lastInsertRowid });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/ads/:id', async (req, res) => {
  try { await db.run('DELETE FROM ads WHERE id = $1', [req.params.id]); res.json({ success: true }); } 
  catch (e) { res.status(500).json({ error: e.message }); }
});
