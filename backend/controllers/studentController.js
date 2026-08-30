const supabase = require('../config/supabase');
const { success, error } = require('../utils/response');
const { ROLES } = require('../config/constants');
const { uploadBuffer, withSignedUrls, removeFile } = require('../config/storage');

async function generateMatricule(schoolId, enrollmentDate) {
  const year = new Date(enrollmentDate || Date.now()).getFullYear().toString().slice(-2);
  const { count } = await supabase
    .from('students')
    .select('id', { count: 'exact', head: true })
    .eq('school_id', schoolId);
  const seq = String((count || 0) + 1).padStart(4, '0');
  return `${year}-${seq}`;
}

async function createStudent(req, res, next) {
  try {
    const { first_name, last_name, date_of_birth, gender, class_id, enrollment_date } = req.body;

    if (class_id) {
      const { data: klass } = await supabase
        .from('classes')
        .select('id')
        .eq('id', class_id)
        .eq('school_id', req.user.school_id)
        .maybeSingle();
      if (!klass) return error(res, { statusCode: 404, message: 'Classe non trouvée' });
    }

    const insertPayload = {
      school_id: req.user.school_id,
      first_name,
      last_name,
      date_of_birth: date_of_birth || null,
      gender: gender || null,
      class_id: class_id || null,
      matricule: await generateMatricule(req.user.school_id, enrollment_date),
    };
    if (enrollment_date) insertPayload.enrollment_date = enrollment_date;

    const { data: student, error: dbError } = await supabase
      .from('students')
      .insert(insertPayload)
      .select()
      .single();

    if (dbError) throw dbError;

    return success(res, { statusCode: 201, message: 'Élève enregistré avec succès', data: student });
  } catch (err) {
    next(err);
  }
}

async function listStudents(req, res, next) {
  try {
    const { class_id } = req.query;

    if (req.user.role === ROLES.PARENT) {
      const { data, error: dbError } = await supabase
        .from('parent_students')
        .select('relationship, students(*, classes(name))')
        .eq('parent_id', req.user.id);
      if (dbError) throw dbError;

      let students = data.map((row) => {
        const { classes, ...student } = row.students;
        return { ...student, class_name: classes?.name || null, relationship: row.relationship };
      });
      if (class_id) students = students.filter((s) => s.class_id === class_id);

      return success(res, { data: students });
    }

    if (req.user.role === ROLES.TEACHER) {
      const { data: assignments, error: assignError } = await supabase
        .from('teacher_classes')
        .select('class_id')
        .eq('teacher_id', req.user.id);
      if (assignError) throw assignError;

      const classIds = [...new Set(assignments.map((a) => a.class_id))];
      if (classIds.length === 0) return success(res, { data: [] });

      let query = supabase.from('students').select('*').in('class_id', classIds);
      if (class_id) query = query.eq('class_id', class_id);

      const { data, error: dbError } = await query.order('last_name', { ascending: true });
      if (dbError) throw dbError;

      return success(res, { data });
    }

    let query = supabase.from('students').select('*').eq('school_id', req.user.school_id);
    if (class_id) query = query.eq('class_id', class_id);

    const { data, error: dbError } = await query.order('last_name', { ascending: true });
    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

async function canAccessStudent(user, student) {
  if (user.role === ROLES.ADMIN) return true;

  if (user.role === ROLES.TEACHER) {
    if (!student.class_id) return false;
    const { data } = await supabase
      .from('teacher_classes')
      .select('id')
      .eq('teacher_id', user.id)
      .eq('class_id', student.class_id)
      .maybeSingle();
    return !!data;
  }

  if (user.role === ROLES.PARENT) {
    const { data } = await supabase
      .from('parent_students')
      .select('id')
      .eq('parent_id', user.id)
      .eq('student_id', student.id)
      .maybeSingle();
    return !!data;
  }

  return false;
}

async function getStudent(req, res, next) {
  try {
    const { data: student, error: dbError } = await supabase
      .from('students')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();

    if (dbError) throw dbError;
    if (!student) return error(res, { statusCode: 404, message: 'Élève non trouvé' });

    const allowed = await canAccessStudent(req.user, student);
    if (!allowed) return error(res, { statusCode: 403, message: 'Accès refusé' });

    return success(res, { data: student });
  } catch (err) {
    next(err);
  }
}

async function updateStudent(req, res, next) {
  try {
    const { first_name, last_name, date_of_birth, gender, class_id, is_active } = req.body;

    if (class_id) {
      const { data: klass } = await supabase
        .from('classes')
        .select('id')
        .eq('id', class_id)
        .eq('school_id', req.user.school_id)
        .maybeSingle();
      if (!klass) return error(res, { statusCode: 404, message: 'Classe non trouvée' });
    }

    const updates = { updated_at: new Date().toISOString() };
    if (first_name !== undefined) updates.first_name = first_name;
    if (last_name !== undefined) updates.last_name = last_name;
    if (date_of_birth !== undefined) updates.date_of_birth = date_of_birth;
    if (gender !== undefined) updates.gender = gender;
    if (class_id !== undefined) updates.class_id = class_id;
    if (is_active !== undefined) updates.is_active = is_active;

    const { data: student, error: dbError } = await supabase
      .from('students')
      .update(updates)
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .select()
      .maybeSingle();

    if (dbError) throw dbError;
    if (!student) return error(res, { statusCode: 404, message: 'Élève non trouvé' });

    return success(res, { message: 'Élève mis à jour', data: student });
  } catch (err) {
    next(err);
  }
}

async function deleteStudent(req, res, next) {
  try {
    const { data: student, error: dbError } = await supabase
      .from('students')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .select()
      .maybeSingle();

    if (dbError) throw dbError;
    if (!student) return error(res, { statusCode: 404, message: 'Élève non trouvé' });

    return success(res, { message: 'Élève désactivé' });
  } catch (err) {
    next(err);
  }
}

async function linkParent(req, res, next) {
  try {
    const { parent_id, relationship } = req.body;

    const { data: student } = await supabase
      .from('students')
      .select('id')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!student) return error(res, { statusCode: 404, message: 'Élève non trouvé' });

    const { data: parent } = await supabase
      .from('users')
      .select('id')
      .eq('id', parent_id)
      .eq('school_id', req.user.school_id)
      .eq('role', ROLES.PARENT)
      .maybeSingle();
    if (!parent) return error(res, { statusCode: 404, message: 'Parent non trouvé' });

    const { data: link, error: dbError } = await supabase
      .from('parent_students')
      .insert({ parent_id, student_id: req.params.id, relationship: relationship || null })
      .select()
      .single();

    if (dbError) {
      if (dbError.code === '23505') {
        return error(res, { statusCode: 409, message: 'Ce parent est déjà associé à cet élève' });
      }
      throw dbError;
    }

    return success(res, { statusCode: 201, message: "Parent associé à l'élève", data: link });
  } catch (err) {
    next(err);
  }
}

async function unlinkParent(req, res, next) {
  try {
    const { data: student } = await supabase
      .from('students')
      .select('id')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!student) return error(res, { statusCode: 404, message: 'Élève non trouvé' });

    const { data, error: dbError } = await supabase
      .from('parent_students')
      .delete()
      .eq('student_id', req.params.id)
      .eq('parent_id', req.params.parentId)
      .select();

    if (dbError) throw dbError;
    if (!data || data.length === 0) {
      return error(res, { statusCode: 404, message: 'Association non trouvée' });
    }

    return success(res, { message: "Parent dissocié de l'élève" });
  } catch (err) {
    next(err);
  }
}

async function getStudentParents(req, res, next) {
  try {
    const { data: student } = await supabase
      .from('students')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!student) return error(res, { statusCode: 404, message: 'Élève non trouvé' });

    const allowed = await canAccessStudent(req.user, student);
    if (!allowed) return error(res, { statusCode: 403, message: 'Accès refusé' });

    const { data, error: dbError } = await supabase
      .from('parent_students')
      .select('id, relationship, created_at, users(id, full_name, email, phone)')
      .eq('student_id', student.id);

    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

async function uploadStudentDocument(req, res, next) {
  try {
    const { data: student } = await supabase
      .from('students')
      .select('id')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!student) return error(res, { statusCode: 404, message: 'Élève non trouvé' });

    if (!req.file) return error(res, { statusCode: 422, message: 'Aucun fichier fourni' });

    const key = await uploadBuffer('documents', req.file);

    const { data: doc, error: dbError } = await supabase
      .from('student_documents')
      .insert({
        student_id: student.id,
        school_id: req.user.school_id,
        label: req.body.label || req.file.originalname,
        file_url: key,
        uploaded_by: req.user.id,
      })
      .select()
      .single();
    if (dbError) throw dbError;

    return success(res, { statusCode: 201, message: 'Document ajouté', data: doc });
  } catch (err) {
    next(err);
  }
}

async function listStudentDocuments(req, res, next) {
  try {
    const { data: student } = await supabase
      .from('students')
      .select('id')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!student) return error(res, { statusCode: 404, message: 'Élève non trouvé' });

    const { data, error: dbError } = await supabase
      .from('student_documents')
      .select('*')
      .eq('student_id', student.id)
      .order('created_at', { ascending: false });
    if (dbError) throw dbError;

    return success(res, { data: await withSignedUrls('documents', data) });
  } catch (err) {
    next(err);
  }
}

async function deleteStudentDocument(req, res, next) {
  try {
    const { data: doc, error: dbError } = await supabase
      .from('student_documents')
      .delete()
      .eq('id', req.params.docId)
      .eq('student_id', req.params.id)
      .eq('school_id', req.user.school_id)
      .select()
      .maybeSingle();
    if (dbError) throw dbError;
    if (!doc) return error(res, { statusCode: 404, message: 'Document non trouvé' });

    await removeFile('documents', doc.file_url);

    return success(res, { message: 'Document supprimé' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createStudent,
  listStudents,
  getStudent,
  updateStudent,
  deleteStudent,
  linkParent,
  unlinkParent,
  getStudentParents,
  canAccessStudent,
  uploadStudentDocument,
  listStudentDocuments,
  deleteStudentDocument,
  generateMatricule,
};
