const bcrypt = require('bcryptjs');
const supabase = require('../config/supabase');
const { success, error } = require('../utils/response');
const { ROLES } = require('../config/constants');

const SALT_ROUNDS = 10;

function sanitizeUser(user) {
  const { password_hash, ...rest } = user;
  return rest;
}

async function listAdmins(req, res, next) {
  try {
    const { data, error: dbError } = await supabase
      .from('users')
      .select('id, full_name, email, is_active, is_owner, last_login_at, created_at')
      .eq('role', ROLES.SUPER_ADMIN)
      .order('created_at', { ascending: true });
    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

async function createAdmin(req, res, next) {
  try {
    const { full_name, email, password } = req.body;

    const { data: existing } = await supabase.from('users').select('id').eq('email', email).maybeSingle();
    if (existing) {
      return error(res, { statusCode: 409, message: 'Cet email est déjà utilisé' });
    }

    const password_hash = await bcrypt.hash(password, SALT_ROUNDS);

    const { data: admin, error: dbError } = await supabase
      .from('users')
      .insert({
        school_id: null,
        full_name,
        email,
        password_hash,
        role: ROLES.SUPER_ADMIN,
      })
      .select()
      .single();
    if (dbError) throw dbError;

    return success(res, { statusCode: 201, message: 'Membre ajouté avec succès', data: sanitizeUser(admin) });
  } catch (err) {
    next(err);
  }
}

async function updateAdminStatus(req, res, next) {
  try {
    if (req.params.id === req.user.id) {
      return error(res, { statusCode: 422, message: 'Vous ne pouvez pas désactiver votre propre compte' });
    }

    const { is_active } = req.body;

    const { data: admin, error: dbError } = await supabase
      .from('users')
      .update({ is_active, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('role', ROLES.SUPER_ADMIN)
      .select()
      .maybeSingle();
    if (dbError) throw dbError;
    if (!admin) return error(res, { statusCode: 404, message: 'Membre non trouvé' });

    return success(res, {
      message: is_active ? 'Membre réactivé' : 'Membre désactivé',
      data: sanitizeUser(admin),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { listAdmins, createAdmin, updateAdminStatus };
