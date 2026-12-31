const express = require('express');
const db = require('../models/db');
const { requireAuth } = require('../middleware/auth');
const { upload, uploadToSupabase } = require('../middleware/upload');
const bcrypt = require('bcryptjs');

const router = express.Router();
router.use(requireAuth);

router.get('/stats', async (req, res) => {
  try {
    const totalProducts = (await db.get('SELECT COUNT(*)::int c FROM products')).c;
    const totalOrders = (await db.get('SELECT COUNT(*)::int c FROM orders')).c;
    const totalCustomers = (await db.get('SELECT COUNT(DISTINCT phone)::int c FROM orders')).c;
    const revenue = (await db.get("SELECT COALESCE(SUM(total),0) s FROM orders WHERE status != 'cancelled'")).s;
    res.json({ totalProducts, totalOrders, totalCustomers, revenue });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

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
  } catch (e) { res.status(500).json({ error: e.message }); }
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
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/orders', async (req, res) => {
  try {
    const orders = await db.all('SELECT * FROM orders ORDER BY created_at DESC LIMIT 200');
    const items = await db.all('SELECT * FROM order_items WHERE order_id = ANY($1::int[])', [orders.map(o => o.id)]);
    res.json(orders.map(o => ({ ...o, items: items.filter(i => i.order_id === o.id) })));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/orders/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    if (!['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
    await db.run('UPDATE orders SET status = $1 WHERE id = $2', [status, req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/registered-customers', async (req, res) => {
  try { res.json(await db.all('SELECT id, full_name, email, phone, created_at FROM customers ORDER BY created_at DESC')); } 
  catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/ads', async (req, res) => {
  try {
    const ads = await db.all(`
      SELECT a.*,
      (SELECT COUNT(*)::int FROM ad_likes WHERE ad_id = a.id) as like_count,
      (SELECT COUNT(*)::int FROM ad_comments WHERE ad_id = a.id) as comment_count,
      (SELECT COUNT(*)::int FROM ad_archives WHERE ad_id = a.id) as archive_count
      FROM ads a ORDER BY a.created_at DESC
    `);
    res.json(ads);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/ads', async (req, res) => {
  try {
    const b = req.body || {};
    if (!b.media_url) return res.status(400).json({ error: 'Media required' });
    const link = String(b.link_url || '').trim();
    if (link && !/^(https?:\/\/|\/(?!\/))/i.test(link)) return res.status(400).json({ error: 'Link must start with https:// or /' });
    const info = await db.run(
      `INSERT INTO ads (title, type, media_url, link_url, active, position) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [b.title || '', b.type === 'video' ? 'video' : 'image', b.media_url, link || null, 1, ['story', 'home_new'].includes(b.position) ? b.position : 'home_footer']
    );
    res.json({ id: info.lastInsertRowid });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/ads/:id', async (req, res) => {
  try {
    for (const table of ['ad_likes', 'ad_comments', 'ad_archives']) await db.run(`DELETE FROM ${table} WHERE ad_id = $1`, [req.params.id]);
    await db.run('DELETE FROM ads WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  }
  catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/archives', async (req, res) => {
  try {
    const rows = await db.all(`
      SELECT a.id, a.created_at, ad.title as ad_title, ad.media_url, c.full_name as customer_name, c.email
      FROM ad_archives a
      JOIN ads ad ON a.ad_id = ad.id
      JOIN customers c ON a.customer_id = c.id
      ORDER BY a.created_at DESC
    `);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/affiliates', async (req, res) => {
  try { res.json(await db.all('SELECT * FROM affiliates ORDER BY created_at DESC')); } 
  catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/affiliates', async (req, res) => {
  try {
    const { name, email } = req.body;
    if (!name || !email) return res.status(400).json({ error: 'Name and email required' });
    const code = 'AFF-' + Math.random().toString(36).substring(2, 7).toUpperCase();
    await db.run('INSERT INTO affiliates (name, email, code) VALUES ($1, $2, $3)', [name, email, code]);
    res.json({ success: true, code });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/affiliates/:id', async (req, res) => {
  try {
    await db.run('UPDATE affiliates SET status = $1 WHERE id = $2', [req.body.status, req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/affiliates/:id', async (req, res) => {
  try { await db.run('DELETE FROM affiliates WHERE id = $1', [req.params.id]); res.json({ success: true }); } 
  catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/settings', async (req, res) => {
  try {
    const rows = await db.all('SELECT * FROM settings');
    const obj = {};
    rows.forEach(function(r) { obj[r.key] = r.value; });
    res.json(obj);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/settings', async (req, res) => {
  try {
    const updates = req.body || {};
    const keys = Object.keys(updates);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      let val = String(updates[k]);
      if (['instagram', 'tiktok', 'youtube'].includes(k) && val && !val.startsWith('http')) {
        val = 'https://' + val;
      }
      await db.run(`INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [k, val]);
    }
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/change-password', async (req, res) => {
  try {
    const b = req.body || {};
    if (!b.current || !b.next || b.next.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
    const user = await db.get('SELECT * FROM users WHERE id = $1', [req.user.id]);
    if (!bcrypt.compareSync(b.current, user.password)) return res.status(401).json({ error: 'Current password is incorrect' });
    const hash = bcrypt.hashSync(b.next, 10);
    await db.run('UPDATE users SET password = $1 WHERE id = $2', [hash, req.user.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
