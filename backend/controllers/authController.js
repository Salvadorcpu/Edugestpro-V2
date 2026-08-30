const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const supabase = require('../config/supabase');
const { signToken } = require('../utils/jwt');
const { success, error } = require('../utils/response');
const mailer = require('../config/mailer');

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function sanitizeUser(user) {
  const { password_hash, schools, ...rest } = user;
  return rest;
}

function logLoginEvent(req, { school_id, user_id, user_name, role, action }) {
  supabase
    .from('audit_logs')
    .insert({
      school_id: school_id || null,
      user_id: user_id || null,
      user_name: user_name || null,
      role: role || null,
      action,
      resource: 'auth',
      method: req.method,
      path: req.originalUrl,
      status_code: action === 'login' ? 200 : 401,
      ip: req.ip,
    })
    .then(() => {})
    .catch(() => {});
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const { data: user, error: dbError } = await supabase
      .from('users')
      .select('*, schools(is_active)')
      .eq('email', email)
      .maybeSingle();

    if (dbError) throw dbError;

    if (!user || !user.is_active) {
      logLoginEvent(req, { user_name: email, action: 'login_failed' });
      return error(res, { statusCode: 401, message: 'Identifiants incorrects' });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      logLoginEvent(req, {
        school_id: user.school_id,
        user_id: user.id,
        user_name: user.full_name,
        role: user.role,
        action: 'login_failed',
      });
      return error(res, { statusCode: 401, message: 'Identifiants incorrects' });
    }

    if (user.school_id && user.schools && !user.schools.is_active) {
      return error(res, { statusCode: 403, message: 'Cette école a été suspendue. Contactez EduGestPro.' });
    }

    const token = signToken({ id: user.id, school_id: user.school_id, role: user.role });

    await supabase.from('users').update({ last_login_at: new Date().toISOString() }).eq('id', user.id);

    logLoginEvent(req, {
      school_id: user.school_id,
      user_id: user.id,
      user_name: user.full_name,
      role: user.role,
      action: 'login',
    });

    return success(res, {
      message: 'Connexion réussie',
      data: { token, user: sanitizeUser(user) },
    });
  } catch (err) {
    next(err);
  }
}

async function me(req, res, next) {
  try {
    return success(res, { data: { user: req.user } });
  } catch (err) {
    next(err);
  }
}

async function updatePassword(req, res, next) {
  try {
    const { current_password, new_password } = req.body;

    const { data: user, error: dbError } = await supabase
      .from('users')
      .select('id, password_hash')
      .eq('id', req.user.id)
      .single();
    if (dbError) throw dbError;

    const validPassword = await bcrypt.compare(current_password, user.password_hash);
    if (!validPassword) {
      return error(res, { statusCode: 401, message: 'Mot de passe actuel incorrect' });
    }

    const password_hash = await bcrypt.hash(new_password, 10);
    const { error: updateError } = await supabase
      .from('users')
      .update({ password_hash, must_change_password: false, updated_at: new Date().toISOString() })
      .eq('id', req.user.id);
    if (updateError) throw updateError;

    return success(res, { message: 'Mot de passe mis à jour' });
  } catch (err) {
    next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    const genericMessage = 'Si un compte existe avec cet email, un lien de réinitialisation a été envoyé.';

    const { data: user, error: dbError } = await supabase
      .from('users')
      .select('id, full_name, email, is_active')
      .eq('email', email)
      .maybeSingle();
    if (dbError) throw dbError;

    if (user && user.is_active) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const { error: insertError } = await supabase.from('password_reset_tokens').insert({
        user_id: user.id,
        token_hash: hashToken(rawToken),
        expires_at: new Date(Date.now() + RESET_TOKEN_TTL_MS).toISOString(),
      });
      if (insertError) throw insertError;

      const resetUrl = `${process.env.FRONTEND_PUBLIC_URL || 'http://localhost:5173'}/reinitialiser-mot-de-passe?token=${rawToken}`;
      await mailer.sendMail({
        to: user.email,
        subject: 'Réinitialisation de votre mot de passe EduGestPro',
        text: `Bonjour ${user.full_name},\n\nVous avez demandé la réinitialisation de votre mot de passe. Cliquez sur ce lien (valable 1 heure) :\n${resetUrl}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez cet email.`,
        html: `<p>Bonjour ${user.full_name},</p><p>Vous avez demandé la réinitialisation de votre mot de passe. Cliquez sur le lien ci-dessous (valable 1 heure) :</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.</p>`,
      });
    }

    return success(res, { message: genericMessage });
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const { token, new_password } = req.body;

    const { data: resetToken, error: dbError } = await supabase
      .from('password_reset_tokens')
      .select('*')
      .eq('token_hash', hashToken(token))
      .maybeSingle();
    if (dbError) throw dbError;

    const isExpired = !resetToken || resetToken.used_at || new Date(resetToken.expires_at) < new Date();
    if (isExpired) {
      return error(res, { statusCode: 400, message: 'Ce lien est invalide ou a expiré. Demandez-en un nouveau.' });
    }

    const password_hash = await bcrypt.hash(new_password, 10);
    const { error: updateError } = await supabase
      .from('users')
      .update({ password_hash, must_change_password: false, updated_at: new Date().toISOString() })
      .eq('id', resetToken.user_id);
    if (updateError) throw updateError;

    await supabase.from('password_reset_tokens').update({ used_at: new Date().toISOString() }).eq('id', resetToken.id);

    return success(res, { message: 'Mot de passe réinitialisé avec succès. Vous pouvez vous connecter.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { login, me, updatePassword, forgotPassword, resetPassword };
