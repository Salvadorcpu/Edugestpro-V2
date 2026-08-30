const crypto = require('crypto');
const path = require('path');
const supabase = require('./supabase');

const SIGNED_URL_TTL_SECONDS = 60 * 60; // 1 hour

function randomKey(originalname) {
  const ext = path.extname(originalname || '');
  return `${crypto.randomUUID()}${ext}`;
}

async function uploadBuffer(bucket, file) {
  const key = randomKey(file.originalname);
  const { error } = await supabase.storage
    .from(bucket)
    .upload(key, file.buffer, { contentType: file.mimetype, upsert: false });
  if (error) throw error;
  return key;
}

function getPublicUrl(bucket, key) {
  if (!key) return null;
  const { data } = supabase.storage.from(bucket).getPublicUrl(key);
  return data.publicUrl;
}

// Legacy rows created before this migration store a local path like
// "/uploads/<file>" — those still resolve via the static /uploads route,
// so they're returned unchanged instead of being run through Storage.
function isLegacyPath(value) {
  return typeof value === 'string' && value.startsWith('/uploads/');
}

async function getSignedUrl(bucket, key) {
  if (!key) return null;
  if (isLegacyPath(key)) return key;
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(key, SIGNED_URL_TTL_SECONDS);
  if (error) return null;
  return data.signedUrl;
}

async function withSignedUrls(bucket, rows, field = 'file_url') {
  return Promise.all(
    rows.map(async (row) => ({ ...row, [field]: await getSignedUrl(bucket, row[field]) }))
  );
}

async function removeFile(bucket, key) {
  if (!key || isLegacyPath(key)) return;
  await supabase.storage.from(bucket).remove([key]);
}

module.exports = { uploadBuffer, getPublicUrl, getSignedUrl, withSignedUrls, removeFile, isLegacyPath };
