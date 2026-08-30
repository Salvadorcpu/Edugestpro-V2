const { verifyToken } = require('../utils/jwt');
const { error } = require('../utils/response');
const supabase = require('../config/supabase');

async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      return error(res, { statusCode: 401, message: 'Authentification requise' });
    }

    const token = header.split(' ')[1];
    const payload = verifyToken(token);

    const { data: user, error: dbError } = await supabase
      .from('users')
      .select('id, school_id, full_name, email, role, is_active, is_owner, must_change_password, schools(is_active)')
      .eq('id', payload.id)
      .single();

    if (dbError || !user || !user.is_active) {
      return error(res, { statusCode: 401, message: 'Session invalide' });
    }

    if (user.school_id && user.schools && !user.schools.is_active) {
      return error(res, { statusCode: 403, message: 'Cette école a été suspendue. Contactez EduGestPro.' });
    }

    delete user.schools;
    req.user = user;
    next();
  } catch (err) {
    return error(res, { statusCode: 401, message: 'Token invalide ou expiré' });
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return error(res, { statusCode: 403, message: 'Accès refusé' });
    }
    next();
  };
}

function requireOwner(req, res, next) {
  if (!req.user || !req.user.is_owner) {
    return error(res, { statusCode: 403, message: 'Accès réservé au propriétaire de la plateforme' });
  }
  next();
}

module.exports = { authenticate, authorize, requireOwner };
