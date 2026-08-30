const supabase = require('../config/supabase');
const { success } = require('../utils/response');

async function listAuditLogs(req, res, next) {
  try {
    const { resource, action, user_id } = req.query;

    let query = supabase.from('audit_logs').select('*').eq('school_id', req.user.school_id);
    if (resource) query = query.eq('resource', resource);
    if (action) query = query.eq('action', action);
    if (user_id) query = query.eq('user_id', user_id);

    const { data, error: dbError } = await query.order('created_at', { ascending: false }).limit(200);
    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

module.exports = { listAuditLogs };
