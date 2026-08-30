const bcrypt = require('bcryptjs');
const supabase = require('../config/supabase');
const { success, error } = require('../utils/response');
const { ROLES } = require('../config/constants');
const { slugify } = require('../utils/slug');
const { generateTempPassword } = require('../utils/password');
const { uploadBuffer, getPublicUrl } = require('../config/storage');

const SALT_ROUNDS = 10;
const PUBLIC_FIELDS =
  'name, slug, logo_url, primary_color, secondary_color, login_image_url, welcome_message, favicon_url, browser_title, font_family';

function sanitizeUser(user) {
  const { password_hash, ...rest } = user;
  return rest;
}

async function generateUniqueSlug(schoolName) {
  const base = slugify(schoolName) || 'ecole';
  let slug = base;
  let suffix = 2;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const { data } = await supabase.from('schools').select('id').eq('slug', slug).maybeSingle();
    if (!data) return slug;
    slug = `${base}-${suffix}`;
    suffix += 1;
  }
}

async function listSchools(req, res, next) {
  try {
    const { data, error: dbError } = await supabase
      .from('schools')
      .select('id, name, slug, email, phone, is_active, created_at')
      .order('created_at', { ascending: false });
    if (dbError) throw dbError;

    const withStats = await Promise.all(
      data.map(async (school) => {
        const [{ count: studentsCount }, { data: staff }] = await Promise.all([
          supabase
            .from('students')
            .select('id', { count: 'exact', head: true })
            .eq('school_id', school.id)
            .eq('is_active', true),
          supabase.from('users').select('last_login_at').eq('school_id', school.id),
        ]);

        const lastActiveAt = staff.reduce((latest, u) => {
          if (!u.last_login_at) return latest;
          return !latest || u.last_login_at > latest ? u.last_login_at : latest;
        }, null);

        return {
          ...school,
          students_count: studentsCount || 0,
          users_count: staff.length,
          last_active_at: lastActiveAt,
        };
      })
    );

    return success(res, { data: withStats });
  } catch (err) {
    next(err);
  }
}

async function updateSchoolStatus(req, res, next) {
  try {
    const { is_active } = req.body;

    const { data: school, error: dbError } = await supabase
      .from('schools')
      .update({ is_active })
      .eq('id', req.params.id)
      .select()
      .maybeSingle();
    if (dbError) throw dbError;
    if (!school) return error(res, { statusCode: 404, message: 'École non trouvée' });

    return success(res, {
      message: is_active ? 'École réactivée' : 'École suspendue',
      data: school,
    });
  } catch (err) {
    next(err);
  }
}

async function resetAdminPassword(req, res, next) {
  try {
    const { new_password } = req.body;

    const { data: admin, error: adminError } = await supabase
      .from('users')
      .select('id, email')
      .eq('school_id', req.params.id)
      .eq('role', ROLES.ADMIN)
      .maybeSingle();
    if (adminError) throw adminError;
    if (!admin) return error(res, { statusCode: 404, message: 'Aucun administrateur trouvé pour cette école' });

    const password_hash = await bcrypt.hash(new_password, SALT_ROUNDS);
    const { error: updateError } = await supabase
      .from('users')
      .update({ password_hash, must_change_password: true, updated_at: new Date().toISOString() })
      .eq('id', admin.id);
    if (updateError) throw updateError;

    return success(res, { message: `Mot de passe réinitialisé pour ${admin.email}` });
  } catch (err) {
    next(err);
  }
}

async function createSchool(req, res, next) {
  try {
    const { school_name, school_email, school_phone, school_address, admin_full_name, admin_email } = req.body;

    const { data: existing } = await supabase.from('users').select('id').eq('email', admin_email).maybeSingle();
    if (existing) {
      return error(res, { statusCode: 409, message: 'Cet email est déjà utilisé' });
    }

    const slug = await generateUniqueSlug(school_name);

    const { data: school, error: schoolError } = await supabase
      .from('schools')
      .insert({
        name: school_name,
        email: school_email || null,
        phone: school_phone || null,
        address: school_address || null,
        slug,
      })
      .select()
      .single();
    if (schoolError) throw schoolError;

    const temporaryPassword = generateTempPassword();
    const password_hash = await bcrypt.hash(temporaryPassword, SALT_ROUNDS);

    const { data: admin, error: adminError } = await supabase
      .from('users')
      .insert({
        school_id: school.id,
        full_name: admin_full_name,
        email: admin_email,
        password_hash,
        role: ROLES.ADMIN,
        must_change_password: true,
      })
      .select()
      .single();

    if (adminError) {
      await supabase.from('schools').delete().eq('id', school.id);
      throw adminError;
    }

    return success(res, {
      statusCode: 201,
      message: 'École créée avec succès',
      data: { school, admin: sanitizeUser(admin), temporary_password: temporaryPassword },
    });
  } catch (err) {
    next(err);
  }
}

async function getBranding(req, res, next) {
  try {
    const { data: school, error: dbError } = await supabase
      .from('schools')
      .select(PUBLIC_FIELDS)
      .eq('slug', req.params.slug)
      .maybeSingle();
    if (dbError) throw dbError;
    if (!school) return error(res, { statusCode: 404, message: 'École non trouvée' });

    return success(res, { data: school });
  } catch (err) {
    next(err);
  }
}

async function getMyBranding(req, res, next) {
  try {
    const { data: school, error: dbError } = await supabase
      .from('schools')
      .select(PUBLIC_FIELDS)
      .eq('id', req.user.school_id)
      .maybeSingle();
    if (dbError) throw dbError;

    return success(res, { data: school });
  } catch (err) {
    next(err);
  }
}

async function getMySchool(req, res, next) {
  try {
    const { data: school, error: dbError } = await supabase
      .from('schools')
      .select('*')
      .eq('id', req.user.school_id)
      .maybeSingle();
    if (dbError) throw dbError;

    return success(res, { data: school });
  } catch (err) {
    next(err);
  }
}

async function updateBranding(req, res, next) {
  try {
    const { primary_color, secondary_color, welcome_message, slug, browser_title, font_family } = req.body;
    const updates = {};
    if (primary_color) updates.primary_color = primary_color;
    if (secondary_color) updates.secondary_color = secondary_color;
    if (welcome_message !== undefined) updates.welcome_message = welcome_message;
    if (browser_title !== undefined) updates.browser_title = browser_title;
    if (font_family !== undefined) updates.font_family = font_family;

    if (slug) {
      const { data: existing } = await supabase.from('schools').select('id').eq('slug', slug).maybeSingle();
      if (existing && existing.id !== req.user.school_id) {
        return error(res, { statusCode: 409, message: 'Cet identifiant est déjà utilisé par une autre école' });
      }
      updates.slug = slug;
    }

    if (req.files?.logo?.[0]) {
      const key = await uploadBuffer('branding', req.files.logo[0]);
      updates.logo_url = getPublicUrl('branding', key);
    }
    if (req.files?.login_image?.[0]) {
      const key = await uploadBuffer('branding', req.files.login_image[0]);
      updates.login_image_url = getPublicUrl('branding', key);
    }
    if (req.files?.favicon?.[0]) {
      const key = await uploadBuffer('branding', req.files.favicon[0]);
      updates.favicon_url = getPublicUrl('branding', key);
    }

    const { data: school, error: dbError } = await supabase
      .from('schools')
      .update(updates)
      .eq('id', req.user.school_id)
      .select()
      .single();
    if (dbError) throw dbError;

    return success(res, { message: 'Personnalisation mise à jour', data: school });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getBranding,
  getMyBranding,
  getMySchool,
  updateBranding,
  listSchools,
  createSchool,
  updateSchoolStatus,
  resetAdminPassword,
};
