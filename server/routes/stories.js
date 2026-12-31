const express = require('express');
const db = require('../models/db');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();

// Kreye tab / kolòn ki manke yo (yon sèl fwa)
let ready = null;
function ensure() {
  if (!ready) {
    ready = db.query(`
      CREATE TABLE IF NOT EXISTS stories (
        id SERIAL PRIMARY KEY,
        media_url TEXT NOT NULL,
        type TEXT DEFAULT 'image',
        caption TEXT DEFAULT '',
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      ALTER TABLE stories ENABLE ROW LEVEL SECURITY;
      ALTER TABLE ads ADD COLUMN IF NOT EXISTS link_url TEXT;
      ALTER TABLE ads ADD COLUMN IF NOT EXISTS position TEXT DEFAULT 'home_footer';
    `).catch(e => { ready = null; throw e; });
  }
  return ready;
}
ensure().catch(e => console.error('Stories DB:', e.message));

const wrap = fn => async (req, res) => {
  try { await ensure(); await fn(req, res); }
  catch (e) { console.error('Stories:', e.message); res.status(500).json({ error: 'Story error' }); }
};

// Piblik: story ki gen mwens pase 24è
router.get('/', wrap(async (req, res) => {
  res.json(await db.all("SELECT * FROM stories WHERE created_at > NOW() - INTERVAL '24 hours' ORDER BY created_at ASC"));
}));

// Admin sèlman
router.post('/', requireAuth, wrap(async (req, res) => {
  const b = req.body || {};
  if (!/^https?:\/\//.test(b.media_url || '')) return res.status(400).json({ error: 'Media required' });
  await db.run('INSERT INTO stories (media_url, type, caption) VALUES ($1, $2, $3)',
    [b.media_url, b.type === 'video' ? 'video' : 'image', String(b.caption || '').slice(0, 120)]);
  res.json({ success: true });
}));

// Ajoute yon pub ak plasman li
router.post('/ad', requireAuth, wrap(async (req, res) => {
  const b = req.body || {};
  if (!/^https?:\/\//.test(b.media_url || '')) return res.status(400).json({ error: 'Media required' });
  await db.run('INSERT INTO ads (title, type, media_url, active, link_url, position) VALUES ($1, $2, $3, 1, $4, $5)',
    [String(b.title || ''), b.type === 'video' ? 'video' : 'image', b.media_url, String(b.link_url || ''),
     b.position === 'home_new' ? 'home_new' : 'home_footer']);
  res.json({ success: true });
}));

router.delete('/:id', requireAuth, wrap(async (req, res) => {
  await db.run('DELETE FROM stories WHERE id = $1', [parseInt(req.params.id, 10) || 0]);
  res.json({ success: true });
}));

module.exports = router;
