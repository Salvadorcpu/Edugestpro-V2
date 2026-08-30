const supabase = require('../config/supabase');

const ACTION_BY_METHOD = { POST: 'create', PUT: 'update', DELETE: 'delete' };
const SKIP_PATH_PREFIXES = ['/api/auth/login'];

function resourceFromPath(originalUrl) {
  const clean = originalUrl.replace(/^\/api/, '').split('?')[0];
  const segments = clean.split('/').filter(Boolean);
  return segments[0] || null;
}

function auditLogger(req, res, next) {
  res.on('finish', () => {
    const action = ACTION_BY_METHOD[req.method];
    if (!action) return;
    if (SKIP_PATH_PREFIXES.some((prefix) => req.originalUrl.startsWith(prefix))) return;

    const user = req.user || null;
    supabase
      .from('audit_logs')
      .insert({
        school_id: user?.school_id || null,
        user_id: user?.id || null,
        user_name: user?.full_name || null,
        role: user?.role || null,
        action,
        resource: resourceFromPath(req.originalUrl),
        method: req.method,
        path: req.originalUrl,
        status_code: res.statusCode,
        ip: req.ip,
      })
      .then(() => {})
      .catch(() => {});
  });
  next();
}

module.exports = auditLogger;
