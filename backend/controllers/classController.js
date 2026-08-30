const supabase = require('../config/supabase');
const { success, error } = require('../utils/response');
const { ROLES } = require('../config/constants');

async function createClass(req, res, next) {
  try {
    const { name, level, academic_year } = req.body;

    const { data: klass, error: dbError } = await supabase
      .from('classes')
      .insert({ school_id: req.user.school_id, name, level: level || null, academic_year })
      .select()
      .single();

    if (dbError) {
      if (dbError.code === '23505') {
        return error(res, { statusCode: 409, message: 'Cette classe existe déjà pour cette année scolaire' });
      }
      throw dbError;
    }

    return success(res, { statusCode: 201, message: 'Classe créée avec succès', data: klass });
  } catch (err) {
    next(err);
  }
}

async function listClasses(req, res, next) {
  try {
    if (req.user.role === ROLES.TEACHER) {
      const { data, error: dbError } = await supabase
        .from('teacher_classes')
        .select('subject, classes(*)')
        .eq('teacher_id', req.user.id);

      if (dbError) throw dbError;

      const classes = data.map((row) => ({ ...row.classes, subject: row.subject }));
      return success(res, { data: classes });
    }

    const { data, error: dbError } = await supabase
      .from('classes')
      .select('*')
      .eq('school_id', req.user.school_id)
      .order('created_at', { ascending: false });

    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

async function getClass(req, res, next) {
  try {
    const { data: klass, error: dbError } = await supabase
      .from('classes')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();

    if (dbError) throw dbError;
    if (!klass) return error(res, { statusCode: 404, message: 'Classe non trouvée' });

    if (req.user.role === ROLES.TEACHER) {
      const { data: assignment } = await supabase
        .from('teacher_classes')
        .select('id')
        .eq('teacher_id', req.user.id)
        .eq('class_id', klass.id)
        .maybeSingle();

      if (!assignment) return error(res, { statusCode: 403, message: 'Accès refusé' });
    }

    return success(res, { data: klass });
  } catch (err) {
    next(err);
  }
}

async function updateClass(req, res, next) {
  try {
    const { name, level, academic_year } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (level !== undefined) updates.level = level;
    if (academic_year !== undefined) updates.academic_year = academic_year;

    const { data: klass, error: dbError } = await supabase
      .from('classes')
      .update(updates)
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .select()
      .maybeSingle();

    if (dbError) throw dbError;
    if (!klass) return error(res, { statusCode: 404, message: 'Classe non trouvée' });

    return success(res, { message: 'Classe mise à jour', data: klass });
  } catch (err) {
    next(err);
  }
}

async function deleteClass(req, res, next) {
  try {
    const { data: klass, error: dbError } = await supabase
      .from('classes')
      .delete()
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .select()
      .maybeSingle();

    if (dbError) throw dbError;
    if (!klass) return error(res, { statusCode: 404, message: 'Classe non trouvée' });

    return success(res, { message: 'Classe supprimée' });
  } catch (err) {
    next(err);
  }
}

async function assignTeacher(req, res, next) {
  try {
    const { teacher_id, subject, coefficient } = req.body;

    const { data: klass } = await supabase
      .from('classes')
      .select('id')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!klass) return error(res, { statusCode: 404, message: 'Classe non trouvée' });

    const { data: teacher } = await supabase
      .from('users')
      .select('id')
      .eq('id', teacher_id)
      .eq('school_id', req.user.school_id)
      .eq('role', ROLES.TEACHER)
      .maybeSingle();
    if (!teacher) return error(res, { statusCode: 404, message: 'Enseignant non trouvé' });

    const { data: link, error: dbError } = await supabase
      .from('teacher_classes')
      .insert({
        teacher_id,
        class_id: req.params.id,
        subject: subject || null,
        ...(coefficient ? { coefficient } : {}),
      })
      .select()
      .single();

    if (dbError) {
      if (dbError.code === '23505') {
        return error(res, {
          statusCode: 409,
          message: 'Cet enseignant est déjà assigné à cette classe pour cette matière',
        });
      }
      throw dbError;
    }

    return success(res, { statusCode: 201, message: 'Enseignant assigné à la classe', data: link });
  } catch (err) {
    next(err);
  }
}

async function unassignTeacher(req, res, next) {
  try {
    const { data: klass } = await supabase
      .from('classes')
      .select('id')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!klass) return error(res, { statusCode: 404, message: 'Classe non trouvée' });

    const { data, error: dbError } = await supabase
      .from('teacher_classes')
      .delete()
      .eq('class_id', req.params.id)
      .eq('teacher_id', req.params.teacherId)
      .select();

    if (dbError) throw dbError;
    if (!data || data.length === 0) {
      return error(res, { statusCode: 404, message: 'Assignation non trouvée' });
    }

    return success(res, { message: 'Enseignant retiré de la classe' });
  } catch (err) {
    next(err);
  }
}

async function updateTeacherAssignment(req, res, next) {
  try {
    const { coefficient } = req.body;

    const { data: klass } = await supabase
      .from('classes')
      .select('id')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!klass) return error(res, { statusCode: 404, message: 'Classe non trouvée' });

    const { data, error: dbError } = await supabase
      .from('teacher_classes')
      .update({ coefficient })
      .eq('class_id', req.params.id)
      .eq('teacher_id', req.params.teacherId)
      .select();

    if (dbError) throw dbError;
    if (!data || data.length === 0) {
      return error(res, { statusCode: 404, message: 'Assignation non trouvée' });
    }

    return success(res, { message: 'Coefficient mis à jour', data: data[0] });
  } catch (err) {
    next(err);
  }
}

async function getClassTeachers(req, res, next) {
  try {
    const { data: klass } = await supabase
      .from('classes')
      .select('id')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!klass) return error(res, { statusCode: 404, message: 'Classe non trouvée' });

    if (req.user.role === ROLES.TEACHER) {
      const { data: assignment } = await supabase
        .from('teacher_classes')
        .select('id')
        .eq('teacher_id', req.user.id)
        .eq('class_id', klass.id)
        .maybeSingle();

      if (!assignment) return error(res, { statusCode: 403, message: 'Accès refusé' });
    }

    const { data, error: dbError } = await supabase
      .from('teacher_classes')
      .select('id, subject, created_at, users(id, full_name, email, phone)')
      .eq('class_id', klass.id);

    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createClass,
  listClasses,
  getClass,
  updateClass,
  deleteClass,
  assignTeacher,
  unassignTeacher,
  updateTeacherAssignment,
  getClassTeachers,
};
