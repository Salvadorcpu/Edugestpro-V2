const bcrypt = require('bcryptjs');
const supabase = require('../config/supabase');
const { success, error } = require('../utils/response');
const { generateTempPassword } = require('../utils/password');

const SALT_ROUNDS = 10;

function sanitizeUser(user) {
  const { password_hash, ...rest } = user;
  return rest;
}

async function createStaff(req, res, next) {
  try {
    const { full_name, email, role, phone } = req.body;

    const { data: existing } = await supabase.from('users').select('id').eq('email', email).maybeSingle();
    if (existing) {
      return error(res, { statusCode: 409, message: 'Cet email est déjà utilisé' });
    }

    const temporaryPassword = generateTempPassword();
    const password_hash = await bcrypt.hash(temporaryPassword, SALT_ROUNDS);

    const { data: user, error: dbError } = await supabase
      .from('users')
      .insert({
        school_id: req.user.school_id,
        full_name,
        email,
        password_hash,
        role,
        phone: phone || null,
        must_change_password: true,
      })
      .select()
      .single();

    if (dbError) throw dbError;

    return success(res, {
      statusCode: 201,
      message: 'Compte créé avec succès',
      data: { ...sanitizeUser(user), temporary_password: temporaryPassword },
    });
  } catch (err) {
    next(err);
  }
}

async function listStaff(req, res, next) {
  try {
    const { role } = req.query;
    let query = supabase
      .from('users')
      .select('*, teacher_classes(subject, classes(name))')
      .eq('school_id', req.user.school_id)
      .neq('role', 'admin');

    if (role) {
      query = query.eq('role', role);
    }

    const { data, error: dbError } = await query.order('full_name', { ascending: true });
    if (dbError) throw dbError;

    return success(res, { data: data.map(sanitizeUser) });
  } catch (err) {
    next(err);
  }
}

async function getParentChildren(req, res, next) {
  try {
    const { data: parent } = await supabase
      .from('users')
      .select('id')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .eq('role', 'parent')
      .maybeSingle();
    if (!parent) return error(res, { statusCode: 404, message: 'Parent non trouvé' });

    const { data, error: dbError } = await supabase
      .from('parent_students')
      .select('relationship, students(id, first_name, last_name, class_id)')
      .eq('parent_id', parent.id);
    if (dbError) throw dbError;

    const children = data.map((row) => ({ ...row.students, relationship: row.relationship }));

    return success(res, { data: children });
  } catch (err) {
    next(err);
  }
}

async function getStaff(req, res, next) {
  try {
    const { data: user, error: dbError } = await supabase
      .from('users')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();

    if (dbError) throw dbError;
    if (!user) return error(res, { statusCode: 404, message: 'Utilisateur non trouvé' });

    return success(res, { data: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
}

async function updateStaff(req, res, next) {
  try {
    const { full_name, phone, is_active, password } = req.body;
    const updates = { updated_at: new Date().toISOString() };
    if (full_name !== undefined) updates.full_name = full_name;
    if (phone !== undefined) updates.phone = phone;
    if (is_active !== undefined) updates.is_active = is_active;
    if (password) {
      updates.password_hash = await bcrypt.hash(password, SALT_ROUNDS);
      updates.must_change_password = true;
    }

    const { data: user, error: dbError } = await supabase
      .from('users')
      .update(updates)
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .neq('role', 'admin')
      .select()
      .maybeSingle();

    if (dbError) throw dbError;
    if (!user) return error(res, { statusCode: 404, message: 'Utilisateur non trouvé' });

    return success(res, { message: 'Utilisateur mis à jour', data: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
}

async function deleteStaff(req, res, next) {
  try {
    const { data: user, error: dbError } = await supabase
      .from('users')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .neq('role', 'admin')
      .select()
      .maybeSingle();

    if (dbError) throw dbError;
    if (!user) return error(res, { statusCode: 404, message: 'Utilisateur non trouvé' });

    return success(res, { message: 'Utilisateur désactivé' });
  } catch (err) {
    next(err);
  }
}

module.exports = { createStaff, listStaff, getStaff, updateStaff, deleteStaff, getParentChildren };
