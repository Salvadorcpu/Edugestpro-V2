const supabase = require('../config/supabase');
const { success, error } = require('../utils/response');
const { ROLES } = require('../config/constants');

async function createAnnouncement(req, res, next) {
  try {
    const { title, content, audience } = req.body;

    const { data: announcement, error: dbError } = await supabase
      .from('announcements')
      .insert({
        school_id: req.user.school_id,
        title,
        content,
        audience: audience || 'all',
        created_by: req.user.id,
      })
      .select('*, users(full_name)')
      .single();

    if (dbError) throw dbError;

    return success(res, { statusCode: 201, message: 'Annonce publiée avec succès', data: announcement });
  } catch (err) {
    next(err);
  }
}

async function listAnnouncements(req, res, next) {
  try {
    let query = supabase
      .from('announcements')
      .select('*, users(full_name)')
      .eq('school_id', req.user.school_id);

    if (req.user.role === ROLES.TEACHER) {
      query = query.in('audience', ['all', 'teacher']);
    } else if (req.user.role === ROLES.PARENT) {
      query = query.in('audience', ['all', 'parent']);
    }

    const { data, error: dbError } = await query.order('created_at', { ascending: false });
    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

async function deleteAnnouncement(req, res, next) {
  try {
    const { data: existing, error: findError } = await supabase
      .from('announcements')
      .select('id')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (findError) throw findError;
    if (!existing) return error(res, { statusCode: 404, message: 'Annonce non trouvée' });

    const { error: dbError } = await supabase.from('announcements').delete().eq('id', req.params.id);
    if (dbError) throw dbError;

    return success(res, { message: 'Annonce supprimée avec succès' });
  } catch (err) {
    next(err);
  }
}

module.exports = { createAnnouncement, listAnnouncements, deleteAnnouncement };
