// ============================================
// 100PANIK - Sèvè Express prensipal
// ============================================
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 3000;
app.set('trust proxy', 1); // Render: sinon tout moun pataje menm limit la

// ---------- MIDDLEWARE ----------
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limit jeneral
app.use('/api/', rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false
}));

// ---------- SEKIRITE HEADERS ----------
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=()');
  next();
});

// ---------- ROUTES API ----------
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/shipping', require('./routes/shipping'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/affiliate', require('./routes/affiliate'));
app.use('/api/ads', require('./routes/ads'));
app.use('/api/customer', require('./routes/customer-auth'));


// Wout piblik pou konfigirasyon (Lyen sosyal)
app.get('/api/public-settings', async (req, res) => {
  try {
    const db = require('./models/db');
    const rows = await db.all('SELECT * FROM settings');
    const obj = {};
    rows.forEach(r => obj[r.key] = r.value);
    res.json(obj);
  } catch (e) { res.status(500).json({ error: 'Erè' }); }
});

// ---------- UPLOADS ----------
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads'), {
  maxAge: '7d'
}));

// ---------- APERÇU LYEN PUB ----------
app.get(['/ads', '/ads.html'], async (req, res, next) => {
  const id = parseInt(req.query.ad, 10);
  if (!(id > 0 && id <= 2147483647)) return next();
  try {
    const db = require('./models/db');
    const ad = await db.get('SELECT * FROM ads WHERE id = $1 AND active = 1', [id]);
    if (!ad) return next();
    const esc = v => String(v || '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
    const base = req.protocol + '://' + req.get('host');
    const video = ad.type === 'video';
    const image = video ? (ad.thumb_url || base + '/images/logo.jpg') : ad.media_url;
    const meta = `<meta property="og:title" content="${esc(ad.title || '100PANIK')}">
<meta property="og:description" content="100PANIK">
<meta property="og:url" content="${esc(base + '/ads.html?ad=' + id)}">
<meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="summary_large_image">
${video ? `<meta property="og:video" content="${esc(ad.media_url)}">` : ''}`;
    const html = require('fs').readFileSync(path.join(__dirname, '..', 'public', 'ads.html'), 'utf8');
    res.send(html.replace('</head>', () => meta + '\n</head>'));
  } catch (e) { next(); }
});

// ---------- STATIC PUBLIC ----------
app.use(express.static(path.join(__dirname, '..', 'public'), {
  extensions: ['html'],
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('service-worker.js')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Service-Worker-Allowed', '/');
    }
  }
}));

// ---------- WOUT ADMIN (KORIJE) ----------
app.get('/admin-100panik', (req, res) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
  res.sendFile(path.join(__dirname, '..', 'public', 'admin-100panik.html'));
});

// ---------- FALLBACK ----------
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// ---------- ERROR HANDLER ----------
app.use((err, req, res, next) => {
  console.error('❌', err.message);
  if (err.message && err.message.includes('imaj')) {
    return res.status(400).json({ error: err.message });
  }
  res.status(500).json({ error: 'Erè sèvè' });
});

// Ajoute tab/kolòn ki manke yo (pa efase anyen)
require('./models/db').migrate().catch(e => console.error('Migrasyon:', e.message));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`
╔══════════════════════════════════════════════╗
║  100PANIK — Sèvè ap kouri                    ║
║  http://localhost:${PORT}                       ║
║  Admin: http://localhost:${PORT}/admin-100panik ║
╚══════════════════════════════════════════════╝
  `);
});
