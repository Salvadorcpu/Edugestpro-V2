const supabase = require('../config/supabase');
const { success, error } = require('../utils/response');
const { ROLES } = require('../config/constants');

const SLOT_SELECT = '*, classes(name), users(full_name)';

function normalizeTime(value) {
  return value.slice(0, 5);
}

function timeOverlap(aStart, aEnd, bStart, bEnd) {
  aStart = normalizeTime(aStart);
  aEnd = normalizeTime(aEnd);
  bStart = normalizeTime(bStart);
  bEnd = normalizeTime(bEnd);
  return aStart < bEnd && bStart < aEnd;
}

async function createSlot(req, res, next) {
  try {
    const { class_id, day_of_week, start_time, end_time } = req.body;
    const is_break = !!req.body.is_break;
    const teacher_id = is_break ? null : req.body.teacher_id;
    const subject = is_break ? 'Récréation' : req.body.subject;

    const { data: klass } = await supabase
      .from('classes')
      .select('id, name')
      .eq('id', class_id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!klass) return error(res, { statusCode: 404, message: 'Classe non trouvée' });

    if (teacher_id) {
      const { data: assignment } = await supabase
        .from('teacher_classes')
        .select('id')
        .eq('teacher_id', teacher_id)
        .eq('class_id', class_id)
        .maybeSingle();
      if (!assignment) {
        return error(res, { statusCode: 403, message: "Cet enseignant n'est pas assigné à cette classe" });
      }
    }

    const { data: classSlots, error: classSlotsError } = await supabase
      .from('timetable_slots')
      .select('id, start_time, end_time')
      .eq('class_id', class_id)
      .eq('day_of_week', day_of_week);
    if (classSlotsError) throw classSlotsError;
    if (classSlots.some((s) => timeOverlap(start_time, end_time, s.start_time, s.end_time))) {
      return error(res, { statusCode: 409, message: 'Ce créneau chevauche un autre cours de cette classe' });
    }

    if (teacher_id) {
      const { data: teacherSlots, error: teacherSlotsError } = await supabase
        .from('timetable_slots')
        .select('id, start_time, end_time')
        .eq('teacher_id', teacher_id)
        .eq('day_of_week', day_of_week);
      if (teacherSlotsError) throw teacherSlotsError;
      if (teacherSlots.some((s) => timeOverlap(start_time, end_time, s.start_time, s.end_time))) {
        return error(res, { statusCode: 409, message: 'Cet enseignant a déjà un cours sur ce créneau' });
      }
    }

    const { data: slot, error: dbError } = await supabase
      .from('timetable_slots')
      .insert({
        school_id: req.user.school_id,
        class_id,
        teacher_id: teacher_id || null,
        subject: subject || null,
        day_of_week,
        start_time,
        end_time,
        room: is_break ? null : klass.name,
        is_break,
      })
      .select(SLOT_SELECT)
      .single();
    if (dbError) throw dbError;

    return success(res, { statusCode: 201, message: "Créneau ajouté à l'emploi du temps", data: slot });
  } catch (err) {
    next(err);
  }
}

async function listSlots(req, res, next) {
  try {
    const { class_id } = req.query;

    if (req.user.role === ROLES.TEACHER) {
      const { data, error: dbError } = await supabase
        .from('timetable_slots')
        .select(SLOT_SELECT)
        .eq('school_id', req.user.school_id)
        .eq('teacher_id', req.user.id)
        .order('day_of_week')
        .order('start_time');
      if (dbError) throw dbError;
      return success(res, { data });
    }

    if (req.user.role === ROLES.PARENT) {
      const { data: children, error: childrenError } = await supabase
        .from('parent_students')
        .select('students(class_id)')
        .eq('parent_id', req.user.id);
      if (childrenError) throw childrenError;

      const classIds = [...new Set(children.map((c) => c.students?.class_id).filter(Boolean))];
      if (classIds.length === 0) return success(res, { data: [] });

      const { data, error: dbError } = await supabase
        .from('timetable_slots')
        .select(SLOT_SELECT)
        .eq('school_id', req.user.school_id)
        .in('class_id', classIds)
        .order('day_of_week')
        .order('start_time');
      if (dbError) throw dbError;
      return success(res, { data });
    }

    let query = supabase.from('timetable_slots').select(SLOT_SELECT).eq('school_id', req.user.school_id);
    if (class_id) query = query.eq('class_id', class_id);

    const { data, error: dbError } = await query.order('day_of_week').order('start_time');
    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

async function deleteSlot(req, res, next) {
  try {
    const { data: slot, error: dbError } = await supabase
      .from('timetable_slots')
      .delete()
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .select()
      .maybeSingle();
    if (dbError) throw dbError;
    if (!slot) return error(res, { statusCode: 404, message: 'Créneau non trouvé' });

    return success(res, { message: 'Créneau supprimé' });
  } catch (err) {
    next(err);
  }
}

module.exports = { createSlot, listSlots, deleteSlot };
