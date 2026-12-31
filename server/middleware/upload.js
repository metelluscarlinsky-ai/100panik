const multer = require('multer');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY;

// Kreye kliyan an sèlman lè nou bezwen l (sinon sèvè a kraze si kle yo manke)
let client = null;
function getSupabase() {
  if (!SUPABASE_URL || !SUPABASE_KEY) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_KEY manke sou sèvè a');
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_KEY);
  return client;
}
const BUCKET = 'products-images'; // NON BUCKET LA SE PLURYE (AK YON S)

const storage = multer.memoryStorage();

const ALLOWED = [
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'
];

const upload = multer({
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: function(req, file, cb) {
    if (ALLOWED.indexOf(file.mimetype) === -1) {
      return cb(new Error('Selman imaj oswa video aksepte'));
    }
    cb(null, true);
  }
});

async function uploadToSupabase(file) {
  const supabase = getSupabase();
  const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.jpg';
  const filename = Date.now() + '-' + Math.random().toString(36).slice(2, 9) + ext;

  const result = await supabase.storage
    .from(BUCKET)
    .upload(filename, file.buffer, {
      contentType: file.mimetype,
      upsert: false
    });

  if (result.error) {
    throw new Error('Supabase upload: ' + result.error.message);
  }

  const urlResult = supabase.storage.from(BUCKET).getPublicUrl(filename);
  return urlResult.data.publicUrl;
}

module.exports = { upload, uploadToSupabase, BUCKET };
