const supabase = require('../config/supabase');
const { success, error } = require('../utils/response');
const { ROLES } = require('../config/constants');
const { canAccessStudent } = require('./studentController');

function computeSubjectAverages(termRows) {
  const groups = {};
  for (const row of termRows) {
    const key = row.evaluations.subject;
    if (!groups[key]) {
      groups[key] = { subject: key, weightedSum: 0, coefficientSum: 0, evaluations_count: 0 };
    }
    const normalized = (Number(row.score) / Number(row.evaluations.max_score)) * 20;
    groups[key].weightedSum += normalized * Number(row.evaluations.coefficient);
    groups[key].coefficientSum += Number(row.evaluations.coefficient);
    groups[key].evaluations_count += 1;
  }

  const subjects = Object.values(groups)
    .map((g) => ({
      subject: g.subject,
      average: g.coefficientSum > 0 ? Math.round((g.weightedSum / g.coefficientSum) * 100) / 100 : null,
      evaluations_count: g.evaluations_count,
      weight: g.coefficientSum,
    }))
    .sort((a, b) => a.subject.localeCompare(b.subject));

  const totalWeight = subjects.reduce((sum, s) => sum + s.weight, 0);
  const overallAverage =
    totalWeight > 0
      ? Math.round((subjects.reduce((sum, s) => sum + (s.average || 0) * s.weight, 0) / totalWeight) * 100) / 100
      : null;

  return { subjects, overallAverage };
}

function computeBulletinSubjects(termRows, teacherClasses) {
  const bySubject = {};

  for (const tc of teacherClasses) {
    const key = tc.subject || 'Général';
    bySubject[key] = {
      subject: key,
      teacher_name: tc.users?.full_name || null,
      coefficient: Number(tc.coefficient) || 1,
      devoir: [],
      composition: [],
    };
  }

  for (const row of termRows) {
    const key = row.evaluations.subject || 'Général';
    if (!bySubject[key]) {
      bySubject[key] = { subject: key, teacher_name: null, coefficient: 1, devoir: [], composition: [] };
    }
    const normalized = (Number(row.score) / Number(row.evaluations.max_score)) * 20;
    const type = row.evaluations.type === 'composition' ? 'composition' : 'devoir';
    bySubject[key][type].push(normalized);
  }

  const avg = (arr) => (arr.length ? arr.reduce((sum, v) => sum + v, 0) / arr.length : null);
  const round2 = (v) => (v === null || v === undefined ? null : Math.round(v * 100) / 100);

  const subjects = Object.values(bySubject)
    .map((s) => {
      const devoirAverage = avg(s.devoir);
      const compositionAverage = avg(s.composition);
      const parts = [devoirAverage, compositionAverage].filter((v) => v !== null);
      const moy = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : null;
      const total = moy !== null ? round2(moy * s.coefficient) : null;
      return {
        subject: s.subject,
        teacher_name: s.teacher_name,
        devoir_average: round2(devoirAverage),
        composition_average: round2(compositionAverage),
        average: round2(moy),
        coefficient: s.coefficient,
        total,
        appreciation: appreciationFor(round2(moy)),
      };
    })
    .sort((a, b) => a.subject.localeCompare(b.subject));

  const gradedSubjects = subjects.filter((s) => s.total !== null);
  const totalCoefficient = gradedSubjects.reduce((sum, s) => sum + s.coefficient, 0);
  const totalPoints = gradedSubjects.reduce((sum, s) => sum + s.total, 0);
  const overallAverage = totalCoefficient > 0 ? round2(totalPoints / totalCoefficient) : null;

  return { subjects, overallAverage };
}

function appreciationFor(average) {
  if (average === null || average === undefined) return null;
  if (average >= 16) return 'Excellent';
  if (average >= 14) return 'Très Bien';
  if (average >= 12) return 'Bien';
  if (average >= 10) return 'Assez Bien';
  return 'Insuffisant';
}

async function createEvaluation(req, res, next) {
  try {
    const { class_id, subject, title, term, eval_date, max_score, type } = req.body;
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

    const { data: evaluation, error: dbError } = await supabase
      .from('evaluations')
      .insert({
        school_id: req.user.school_id,
        class_id,
        teacher_id,
        subject,
        title,
        term,
        eval_date,
        max_score: max_score || 20,
        type: type || 'devoir',
      })
      .select()
      .single();

    if (dbError) throw dbError;

    return success(res, { statusCode: 201, message: 'Évaluation créée avec succès', data: evaluation });
  } catch (err) {
    next(err);
  }
}

async function listEvaluations(req, res, next) {
  try {
    const { class_id, term, subject } = req.query;

    let query = supabase.from('evaluations').select('*, grades(count)').eq('school_id', req.user.school_id);

    if (req.user.role === ROLES.TEACHER) {
      query = query.eq('teacher_id', req.user.id);
    }
    if (class_id) query = query.eq('class_id', class_id);
    if (term) query = query.eq('term', term);
    if (subject) query = query.eq('subject', subject);

    const { data, error: dbError } = await query.order('eval_date', { ascending: false });
    if (dbError) throw dbError;

    const withCounts = data.map(({ grades, ...rest }) => ({ ...rest, grades_count: grades?.[0]?.count || 0 }));

    return success(res, { data: withCounts });
  } catch (err) {
    next(err);
  }
}

async function getEvaluation(req, res, next) {
  try {
    const { data: evaluation, error: dbError } = await supabase
      .from('evaluations')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();

    if (dbError) throw dbError;
    if (!evaluation) return error(res, { statusCode: 404, message: 'Évaluation non trouvée' });

    if (req.user.role === ROLES.TEACHER && evaluation.teacher_id !== req.user.id) {
      return error(res, { statusCode: 403, message: 'Accès refusé' });
    }

    return success(res, { data: evaluation });
  } catch (err) {
    next(err);
  }
}

async function updateEvaluation(req, res, next) {
  try {
    const { data: evaluation, error: fetchError } = await supabase
      .from('evaluations')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (fetchError) throw fetchError;
    if (!evaluation) return error(res, { statusCode: 404, message: 'Évaluation non trouvée' });

    if (req.user.role === ROLES.TEACHER && evaluation.teacher_id !== req.user.id) {
      return error(res, { statusCode: 403, message: 'Accès refusé' });
    }

    const { subject, title, term, eval_date, max_score, type } = req.body;
    const updates = {};
    if (subject !== undefined) updates.subject = subject;
    if (title !== undefined) updates.title = title;
    if (term !== undefined) updates.term = term;
    if (eval_date !== undefined) updates.eval_date = eval_date;
    if (max_score !== undefined) updates.max_score = max_score;
    if (type !== undefined) updates.type = type;

    const { data: updated, error: dbError } = await supabase
      .from('evaluations')
      .update(updates)
      .eq('id', evaluation.id)
      .select()
      .single();

    if (dbError) throw dbError;

    return success(res, { message: 'Évaluation mise à jour', data: updated });
  } catch (err) {
    next(err);
  }
}

async function deleteEvaluation(req, res, next) {
  try {
    const { data: evaluation, error: fetchError } = await supabase
      .from('evaluations')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (fetchError) throw fetchError;
    if (!evaluation) return error(res, { statusCode: 404, message: 'Évaluation non trouvée' });

    if (req.user.role === ROLES.TEACHER && evaluation.teacher_id !== req.user.id) {
      return error(res, { statusCode: 403, message: 'Accès refusé' });
    }

    const { error: dbError } = await supabase.from('evaluations').delete().eq('id', evaluation.id);
    if (dbError) throw dbError;

    return success(res, { message: 'Évaluation supprimée' });
  } catch (err) {
    next(err);
  }
}

async function upsertGrades(req, res, next) {
  try {
    const { grades } = req.body;

    const { data: evaluation, error: evalError } = await supabase
      .from('evaluations')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (evalError) throw evalError;
    if (!evaluation) return error(res, { statusCode: 404, message: 'Évaluation non trouvée' });

    if (req.user.role === ROLES.TEACHER && evaluation.teacher_id !== req.user.id) {
      return error(res, { statusCode: 403, message: 'Accès refusé' });
    }

    const overMax = grades.filter((g) => Number(g.score) > Number(evaluation.max_score));
    if (overMax.length > 0) {
      return error(res, {
        statusCode: 422,
        message: `Une ou plusieurs notes dépassent le maximum (${evaluation.max_score})`,
      });
    }

    const studentIds = [...new Set(grades.map((g) => g.student_id))];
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

    const rows = grades.map((g) => ({
      evaluation_id: evaluation.id,
      student_id: g.student_id,
      score: g.score,
      comment: g.comment || null,
      updated_at: new Date().toISOString(),
    }));

    const { data, error: dbError } = await supabase
      .from('grades')
      .upsert(rows, { onConflict: 'evaluation_id,student_id' })
      .select();

    if (dbError) throw dbError;

    return success(res, { message: 'Notes enregistrées', data });
  } catch (err) {
    next(err);
  }
}

async function getEvaluationGrades(req, res, next) {
  try {
    const { data: evaluation, error: evalError } = await supabase
      .from('evaluations')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (evalError) throw evalError;
    if (!evaluation) return error(res, { statusCode: 404, message: 'Évaluation non trouvée' });

    if (req.user.role === ROLES.TEACHER && evaluation.teacher_id !== req.user.id) {
      return error(res, { statusCode: 403, message: 'Accès refusé' });
    }

    const { data, error: dbError } = await supabase
      .from('grades')
      .select('*, students(id, first_name, last_name)')
      .eq('evaluation_id', evaluation.id);

    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

async function getStudentGrades(req, res, next) {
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
      .from('grades')
      .select('id, score, comment, created_at, evaluations(id, subject, title, term, eval_date, max_score, coefficient)')
      .eq('student_id', student.id);

    if (dbError) throw dbError;

    const { term, subject } = req.query;
    let records = data;
    if (term) records = records.filter((r) => r.evaluations.term === term);
    if (subject) records = records.filter((r) => r.evaluations.subject === subject);

    records.sort((a, b) => (a.evaluations.eval_date < b.evaluations.eval_date ? 1 : -1));

    return success(res, { data: records });
  } catch (err) {
    next(err);
  }
}

async function getStudentAverages(req, res, next) {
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
      .from('grades')
      .select('score, evaluations(subject, term, coefficient, max_score)')
      .eq('student_id', student.id);
    if (dbError) throw dbError;

    const { term, subject } = req.query;
    let rows = data;
    if (term) rows = rows.filter((r) => r.evaluations.term === term);
    if (subject) rows = rows.filter((r) => r.evaluations.subject === subject);

    const groups = {};
    for (const row of rows) {
      const key = `${row.evaluations.subject}|${row.evaluations.term}`;
      if (!groups[key]) {
        groups[key] = {
          subject: row.evaluations.subject,
          term: row.evaluations.term,
          weightedSum: 0,
          coefficientSum: 0,
          evaluations_count: 0,
        };
      }
      const normalized = (Number(row.score) / Number(row.evaluations.max_score)) * 20;
      groups[key].weightedSum += normalized * Number(row.evaluations.coefficient);
      groups[key].coefficientSum += Number(row.evaluations.coefficient);
      groups[key].evaluations_count += 1;
    }

    const averages = Object.values(groups).map((g) => ({
      subject: g.subject,
      term: g.term,
      average: g.coefficientSum > 0 ? Math.round((g.weightedSum / g.coefficientSum) * 100) / 100 : null,
      evaluations_count: g.evaluations_count,
    }));

    if (subject && term) {
      return success(res, { data: averages[0] || { subject, term, average: null, evaluations_count: 0 } });
    }

    return success(res, { data: averages });
  } catch (err) {
    next(err);
  }
}

async function getStudentBulletin(req, res, next) {
  try {
    const { term } = req.query;

    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('*, classes(name, academic_year)')
      .eq('id', req.params.studentId)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (studentError) throw studentError;
    if (!student) return error(res, { statusCode: 404, message: 'Élève non trouvé' });

    const allowed = await canAccessStudent(req.user, student);
    if (!allowed) return error(res, { statusCode: 403, message: 'Accès refusé' });

    let teacherClasses = [];
    if (student.class_id) {
      const { data: tcData, error: tcError } = await supabase
        .from('teacher_classes')
        .select('subject, coefficient, users(full_name)')
        .eq('class_id', student.class_id);
      if (tcError) throw tcError;
      teacherClasses = tcData;
    }

    const { data, error: dbError } = await supabase
      .from('grades')
      .select('score, evaluations(subject, term, type, max_score)')
      .eq('student_id', student.id);
    if (dbError) throw dbError;

    const rows = data.filter((r) => r.evaluations.term === term);
    const { subjects, overallAverage } = computeBulletinSubjects(rows, teacherClasses);

    // Per-term and annual class ranking: computed for every classmate (this
    // student included) so the bulletin can show a rank for each of the 3
    // trimesters plus an annual rank, not just the currently viewed term.
    let rank = null;
    let classSize = null;
    const trimesterAverages = { 1: null, 2: null, 3: null };
    const trimesterRanks = { 1: null, 2: null, 3: null };
    const trimesterClassSizes = { 1: null, 2: null, 3: null };
    let annualRank = null;
    let annualClassSize = null;

    if (student.class_id) {
      const { data: classmates, error: classmatesError } = await supabase
        .from('students')
        .select('id')
        .eq('class_id', student.class_id)
        .eq('is_active', true);
      if (classmatesError) throw classmatesError;

      const classmateIds = classmates.map((c) => c.id);
      // A full year of grades for one class (students × subjects × evaluations
      // × 3 terms) can comfortably exceed Supabase/PostgREST's server-side
      // max-rows cap (1000 by default, and .limit() can only ask for fewer
      // rows than that, never more) — a single query would then silently
      // truncate and corrupt every trimester/annual average computed below,
      // so page through with .range() until every row is fetched.
      const classGrades = [];
      const PAGE_SIZE = 1000;
      for (let offset = 0; ; offset += PAGE_SIZE) {
        const { data: page, error: pageError } = await supabase
          .from('grades')
          .select('student_id, score, evaluations(subject, term, type, max_score)')
          .in('student_id', classmateIds)
          .range(offset, offset + PAGE_SIZE - 1);
        if (pageError) throw pageError;
        classGrades.push(...page);
        if (page.length < PAGE_SIZE) break;
      }

      const annualByStudent = new Map();

      for (const t of ['1', '2', '3']) {
        const averagesById = new Map();
        for (const id of classmateIds) {
          const studentRows = classGrades.filter((r) => r.student_id === id && r.evaluations.term === t);
          if (studentRows.length === 0) continue;
          averagesById.set(id, computeBulletinSubjects(studentRows, teacherClasses).overallAverage);
        }

        const studentAvg = t === term ? overallAverage : averagesById.get(student.id) ?? null;
        trimesterAverages[t] = studentAvg;

        const ranked = [...averagesById.values()].filter((avg) => avg !== null);
        trimesterClassSizes[t] = ranked.length;
        trimesterRanks[t] = studentAvg !== null ? 1 + ranked.filter((avg) => avg > studentAvg).length : null;

        if (t === term) {
          rank = trimesterRanks[t];
          classSize = trimesterClassSizes[t];
        }

        for (const [id, avg] of averagesById) {
          if (avg === null) continue;
          if (!annualByStudent.has(id)) annualByStudent.set(id, []);
          annualByStudent.get(id).push(avg);
        }
      }

      // The annual average/rank only makes sense once a student has a grade
      // in all 3 trimesters — a mid-year snapshot (e.g. only trimestre 1
      // done) must not be presented as an annual result.
      const annualAveragesById = new Map();
      for (const [id, avgs] of annualByStudent) {
        if (avgs.length < 3) continue;
        annualAveragesById.set(id, Math.round((avgs.reduce((s, v) => s + v, 0) / avgs.length) * 100) / 100);
      }
      const studentAnnualAverage = annualAveragesById.get(student.id) ?? null;
      const annualRanked = [...annualAveragesById.values()];
      annualClassSize = annualRanked.length;
      annualRank =
        studentAnnualAverage !== null ? 1 + annualRanked.filter((avg) => avg > studentAnnualAverage).length : null;
    }

    const availableAverages = Object.values(trimesterAverages).filter((v) => v !== null);
    const annualAverage =
      availableAverages.length === 3
        ? Math.round((availableAverages.reduce((sum, v) => sum + v, 0) / availableAverages.length) * 100) / 100
        : null;

    let absenceHours = 0;
    const { data: absences, error: absencesError } = await supabase
      .from('attendance_records')
      .select('class_sessions(start_time, end_time)')
      .eq('student_id', student.id)
      .eq('status', 'absent');
    if (absencesError) throw absencesError;
    for (const record of absences) {
      const session = record.class_sessions;
      if (session?.start_time && session?.end_time) {
        const [sh, sm] = session.start_time.split(':').map(Number);
        const [eh, em] = session.end_time.split(':').map(Number);
        const hours = (eh * 60 + em - (sh * 60 + sm)) / 60;
        absenceHours += hours > 0 ? hours : 1;
      } else {
        absenceHours += 1;
      }
    }

    return success(res, {
      data: {
        student: {
          id: student.id,
          first_name: student.first_name,
          last_name: student.last_name,
          matricule: student.matricule,
          class_name: student.classes?.name || null,
          academic_year: student.classes?.academic_year || null,
        },
        term,
        subjects,
        overall_average: overallAverage,
        appreciation: appreciationFor(overallAverage),
        rank,
        class_size: classSize,
        trimester_averages: trimesterAverages,
        trimester_ranks: trimesterRanks,
        trimester_class_sizes: trimesterClassSizes,
        annual_average: annualAverage,
        annual_rank: annualRank,
        annual_class_size: annualClassSize,
        absence_hours: Math.round(absenceHours * 100) / 100,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createEvaluation,
  listEvaluations,
  getEvaluation,
  updateEvaluation,
  deleteEvaluation,
  upsertGrades,
  getEvaluationGrades,
  getStudentGrades,
  getStudentAverages,
  getStudentBulletin,
  computeBulletinSubjects,
};
