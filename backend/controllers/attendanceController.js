const supabase = require('../config/supabase');
const { success, error } = require('../utils/response');
const { ROLES } = require('../config/constants');
const { canAccessStudent } = require('./studentController');
const { sendSms } = require('../config/orangeSms');

async function createSession(req, res, next) {
  try {
    const { class_id, subject, session_date, start_time, end_time } = req.body;
    let teacher_id = req.body.teacher_id;

    const { data: klass } = await supabase
      .from('classes')
      .select('id')
      .eq('id', class_id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!klass) return error(res, { statusCode: 404, message: 'Classe non trouvée' });

    if (req.user.role === ROLES.TEACHER) {
      teacher_id = req.user.id;
    } else if (!teacher_id) {
      return error(res, { statusCode: 422, message: 'teacher_id est requis' });
    }

    const { data: assignment } = await supabase
      .from('teacher_classes')
      .select('id')
      .eq('teacher_id', teacher_id)
      .eq('class_id', class_id)
      .maybeSingle();
    if (!assignment) {
      return error(res, { statusCode: 403, message: "Cet enseignant n'est pas assigné à cette classe" });
    }

    const { data: session, error: dbError } = await supabase
      .from('class_sessions')
      .insert({
        school_id: req.user.school_id,
        class_id,
        teacher_id,
        subject: subject || null,
        session_date,
        start_time: start_time || null,
        end_time: end_time || null,
      })
      .select()
      .single();

    if (dbError) throw dbError;

    return success(res, { statusCode: 201, message: 'Session créée avec succès', data: session });
  } catch (err) {
    next(err);
  }
}

async function listSessions(req, res, next) {
  try {
    const { class_id, date } = req.query;

    let query = supabase.from('class_sessions').select('*').eq('school_id', req.user.school_id);

    if (req.user.role === ROLES.TEACHER) {
      query = query.eq('teacher_id', req.user.id);
    }
    if (class_id) query = query.eq('class_id', class_id);
    if (date) query = query.eq('session_date', date);

    const { data, error: dbError } = await query.order('session_date', { ascending: false });
    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

async function getSession(req, res, next) {
  try {
    const { data: session, error: dbError } = await supabase
      .from('class_sessions')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();

    if (dbError) throw dbError;
    if (!session) return error(res, { statusCode: 404, message: 'Session non trouvée' });

    if (req.user.role === ROLES.TEACHER && session.teacher_id !== req.user.id) {
      return error(res, { statusCode: 403, message: 'Accès refusé' });
    }

    return success(res, { data: session });
  } catch (err) {
    next(err);
  }
}

async function upsertRecords(req, res, next) {
  try {
    const { records } = req.body;

    const { data: session, error: sessionError } = await supabase
      .from('class_sessions')
      .select('*, schools(name)')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (sessionError) throw sessionError;
    if (!session) return error(res, { statusCode: 404, message: 'Session non trouvée' });

    if (req.user.role === ROLES.TEACHER && session.teacher_id !== req.user.id) {
      return error(res, { statusCode: 403, message: 'Accès refusé' });
    }

    const studentIds = [...new Set(records.map((r) => r.student_id))];
    const { data: validStudents, error: studentsError } = await supabase
      .from('students')
      .select('id')
      .eq('school_id', req.user.school_id)
      .in('id', studentIds);
    if (studentsError) throw studentsError;

    const validIds = new Set(validStudents.map((s) => s.id));
    const invalid = studentIds.filter((id) => !validIds.has(id));
    if (invalid.length > 0) {
      return error(res, { statusCode: 422, message: 'Un ou plusieurs élèves sont invalides' });
    }

    const { data: previousRecords, error: previousError } = await supabase
      .from('attendance_records')
      .select('student_id, status')
      .eq('session_id', session.id);
    if (previousError) throw previousError;
    const previousStatusByStudent = new Map(previousRecords.map((r) => [r.student_id, r.status]));

    const rows = records.map((r) => ({
      session_id: session.id,
      student_id: r.student_id,
      status: r.status,
      note: r.note || null,
      updated_at: new Date().toISOString(),
    }));

    const { data, error: dbError } = await supabase
      .from('attendance_records')
      .upsert(rows, { onConflict: 'session_id,student_id' })
      .select();

    if (dbError) throw dbError;

    const newlyAbsentIds = rows
      .filter((r) => r.status === 'absent' && previousStatusByStudent.get(r.student_id) !== 'absent')
      .map((r) => r.student_id);
    if (newlyAbsentIds.length > 0) {
      notifyParentsOfAbsence(session, newlyAbsentIds).catch((err) =>
        console.error('[attendance] échec notification SMS absence:', err)
      );
    }

    return success(res, { message: 'Présences enregistrées', data });
  } catch (err) {
    next(err);
  }
}

async function notifyParentsOfAbsence(session, studentIds) {
  const { data: students, error: studentsError } = await supabase
    .from('students')
    .select('id, first_name, last_name')
    .in('id', studentIds);
  if (studentsError) throw studentsError;

  const { data: links, error: linksError } = await supabase
    .from('parent_students')
    .select('student_id, users(phone, is_active)')
    .in('student_id', studentIds);
  if (linksError) throw linksError;

  const schoolName = session.schools?.name || 'EduGestPro';
  const dateLabel = new Date(session.session_date).toLocaleDateString('fr-FR');
  const subjectLabel = session.subject ? ` en ${session.subject}` : '';

  const studentById = new Map(students.map((s) => [s.id, s]));

  const tasks = links
    .filter((l) => l.users?.is_active && l.users?.phone)
    .map((l) => {
      const student = studentById.get(l.student_id);
      if (!student) return null;
      const message = `${schoolName}: ${student.first_name} ${student.last_name} est absent(e) (non justifié) le ${dateLabel}${subjectLabel}.`;
      return sendSms({ to: l.users.phone, message });
    })
    .filter(Boolean);

  await Promise.allSettled(tasks);
}

async function getSessionRecords(req, res, next) {
  try {
    const { data: session, error: sessionError } = await supabase
      .from('class_sessions')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (sessionError) throw sessionError;
    if (!session) return error(res, { statusCode: 404, message: 'Session non trouvée' });

    if (req.user.role === ROLES.TEACHER && session.teacher_id !== req.user.id) {
      return error(res, { statusCode: 403, message: 'Accès refusé' });
    }

    const { data, error: dbError } = await supabase
      .from('attendance_records')
      .select('*, students(id, first_name, last_name)')
      .eq('session_id', session.id);

    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

async function getStudentHistory(req, res, next) {
  try {
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('*')
      .eq('id', req.params.studentId)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (studentError) throw studentError;
    if (!student) return error(res, { statusCode: 404, message: 'Élève non trouvé' });

    const allowed = await canAccessStudent(req.user, student);
    if (!allowed) return error(res, { statusCode: 403, message: 'Accès refusé' });

    const { data, error: dbError } = await supabase
      .from('attendance_records')
      .select('id, status, note, created_at, class_sessions(id, class_id, subject, session_date, start_time, end_time)')
      .eq('student_id', student.id);

    if (dbError) throw dbError;

    const { from, to } = req.query;
    let records = data;
    if (from) records = records.filter((r) => r.class_sessions.session_date >= from);
    if (to) records = records.filter((r) => r.class_sessions.session_date <= to);

    records.sort((a, b) => (a.class_sessions.session_date < b.class_sessions.session_date ? 1 : -1));

    return success(res, { data: records });
  } catch (err) {
    next(err);
  }
}

async function getAlerts(req, res, next) {
  try {
    const threshold = Number(req.query.threshold) || 3;
    const days = Number(req.query.days) || 30;
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const { data: sessions, error: sessionsError } = await supabase
      .from('class_sessions')
      .select('id')
      .eq('school_id', req.user.school_id)
      .gte('session_date', cutoff);
    if (sessionsError) throw sessionsError;

    const sessionIds = sessions.map((s) => s.id);
    if (sessionIds.length === 0) return success(res, { data: [] });

    const { data: records, error: recordsError } = await supabase
      .from('attendance_records')
      .select('student_id, status, students(first_name, last_name, class_id, is_active)')
      .eq('status', 'absent')
      .in('session_id', sessionIds);
    if (recordsError) throw recordsError;

    const counts = {};
    for (const r of records) {
      if (!r.students || !r.students.is_active) continue;
      if (!counts[r.student_id]) {
        counts[r.student_id] = {
          student_id: r.student_id,
          first_name: r.students.first_name,
          last_name: r.students.last_name,
          class_id: r.students.class_id,
          absences_count: 0,
        };
      }
      counts[r.student_id].absences_count += 1;
    }

    const alerts = Object.values(counts)
      .filter((c) => c.absences_count >= threshold)
      .sort((a, b) => b.absences_count - a.absences_count);

    return success(res, { data: alerts });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createSession,
  listSessions,
  getSession,
  upsertRecords,
  getSessionRecords,
  getStudentHistory,
  getAlerts,
};
