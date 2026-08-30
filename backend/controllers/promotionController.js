const supabase = require('../config/supabase');
const { success, error } = require('../utils/response');
const { computeBulletinSubjects } = require('./gradeController');

const PASSING_AVERAGE = 10;

async function computeAnnualAverage(studentId, classId) {
  const [{ data: grades, error: gradesError }, { data: teacherClasses, error: tcError }] = await Promise.all([
    supabase
      .from('grades')
      .select('score, evaluations(subject, term, type, max_score)')
      .eq('student_id', studentId),
    supabase.from('teacher_classes').select('subject, coefficient, users(full_name)').eq('class_id', classId),
  ]);
  if (gradesError) throw gradesError;
  if (tcError) throw tcError;

  const termAverages = {};
  for (const term of ['1', '2', '3']) {
    const rows = grades.filter((r) => r.evaluations.term === term);
    if (rows.length === 0) continue;
    termAverages[term] = computeBulletinSubjects(rows, teacherClasses).overallAverage;
  }

  const available = Object.values(termAverages).filter((v) => v !== null);
  const annualAverage =
    available.length > 0 ? Math.round((available.reduce((s, v) => s + v, 0) / available.length) * 100) / 100 : null;

  return { annualAverage, termAverages };
}

async function getCandidates(req, res, next) {
  try {
    const { class_id } = req.query;

    const { data: klass } = await supabase
      .from('classes')
      .select('id, name, academic_year')
      .eq('id', class_id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!klass) return error(res, { statusCode: 404, message: 'Classe non trouvée' });

    const { data: students, error: studentsError } = await supabase
      .from('students')
      .select('id, first_name, last_name, matricule')
      .eq('class_id', class_id)
      .eq('school_id', req.user.school_id)
      .eq('is_active', true)
      .order('last_name', { ascending: true });
    if (studentsError) throw studentsError;

    const { data: existingPromotions } = await supabase
      .from('student_promotions')
      .select('student_id, decision, to_class_id')
      .eq('from_class_id', class_id)
      .eq('from_academic_year', klass.academic_year);
    const decisionByStudent = new Map((existingPromotions || []).map((p) => [p.student_id, p]));

    const candidates = await Promise.all(
      students.map(async (student) => {
        const { annualAverage, termAverages } = await computeAnnualAverage(student.id, class_id);
        const existing = decisionByStudent.get(student.id);
        return {
          id: student.id,
          first_name: student.first_name,
          last_name: student.last_name,
          matricule: student.matricule,
          annual_average: annualAverage,
          trimester_averages: termAverages,
          suggested_decision:
            annualAverage === null ? null : annualAverage >= PASSING_AVERAGE ? 'promoted' : 'repeated',
          existing_decision: existing?.decision || null,
          existing_to_class_id: existing?.to_class_id || null,
        };
      })
    );

    return success(res, { data: { class: klass, candidates } });
  } catch (err) {
    next(err);
  }
}

async function applyPromotions(req, res, next) {
  try {
    const { from_class_id, decisions } = req.body;

    const { data: klass } = await supabase
      .from('classes')
      .select('id, academic_year')
      .eq('id', from_class_id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!klass) return error(res, { statusCode: 404, message: 'Classe non trouvée' });

    const studentIds = decisions.map((d) => d.student_id);
    const { data: validStudents, error: studentsError } = await supabase
      .from('students')
      .select('id')
      .eq('school_id', req.user.school_id)
      .eq('class_id', from_class_id)
      .in('id', studentIds);
    if (studentsError) throw studentsError;
    const validIds = new Set(validStudents.map((s) => s.id));
    const invalid = studentIds.filter((id) => !validIds.has(id));
    if (invalid.length > 0) {
      return error(res, { statusCode: 422, message: 'Un ou plusieurs élèves ne sont pas dans cette classe' });
    }

    const results = [];
    for (const d of decisions) {
      const { annualAverage } = await computeAnnualAverage(d.student_id, from_class_id);

      const { data: promotion, error: promoError } = await supabase
        .from('student_promotions')
        .upsert(
          {
            school_id: req.user.school_id,
            student_id: d.student_id,
            from_class_id,
            from_academic_year: klass.academic_year,
            to_class_id: d.decision === 'withdrawn' ? null : d.to_class_id || null,
            decision: d.decision,
            annual_average: annualAverage,
            notes: d.notes || null,
            decided_by: req.user.id,
            decided_at: new Date().toISOString(),
          },
          { onConflict: 'student_id,from_academic_year' }
        )
        .select()
        .single();
      if (promoError) throw promoError;

      const studentUpdates = { updated_at: new Date().toISOString() };
      if (d.decision === 'withdrawn') {
        studentUpdates.is_active = false;
      } else if (d.to_class_id) {
        studentUpdates.class_id = d.to_class_id;
      }
      const { error: updateError } = await supabase
        .from('students')
        .update(studentUpdates)
        .eq('id', d.student_id)
        .eq('school_id', req.user.school_id);
      if (updateError) throw updateError;

      results.push(promotion);
    }

    return success(res, { message: 'Décisions appliquées', data: results });
  } catch (err) {
    next(err);
  }
}

async function getStudentHistory(req, res, next) {
  try {
    const { data: student } = await supabase
      .from('students')
      .select('id')
      .eq('id', req.params.studentId)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!student) return error(res, { statusCode: 404, message: 'Élève non trouvé' });

    const { data, error: dbError } = await supabase
      .from('student_promotions')
      .select(
        '*, from_class:classes!student_promotions_from_class_id_fkey(name, academic_year), to_class:classes!student_promotions_to_class_id_fkey(name, academic_year)'
      )
      .eq('student_id', student.id)
      .order('decided_at', { ascending: false });
    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

module.exports = { getCandidates, applyPromotions, getStudentHistory };
