const supabase = require('../config/supabase');
const { success, error } = require('../utils/response');
const { canAccessStudent } = require('./studentController');

function computeInvoice(invoice) {
  const amountPaid = (invoice.payments || []).reduce((sum, p) => sum + Number(p.amount), 0);
  const amountDue = Number(invoice.amount_due);
  const balance = Math.round((amountDue - amountPaid) * 100) / 100;
  const today = new Date().toISOString().slice(0, 10);
  const isOverdue = balance > 0 && invoice.due_date && invoice.due_date < today;
  const status = balance <= 0 ? 'paid' : isOverdue ? 'overdue' : amountPaid > 0 ? 'partial' : 'pending';
  return { ...invoice, amount_paid: amountPaid, balance, status };
}

async function createFeeSchedule(req, res, next) {
  try {
    const { class_id, academic_year, label, amount, due_date } = req.body;

    const { data: klass } = await supabase
      .from('classes')
      .select('id')
      .eq('id', class_id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!klass) return error(res, { statusCode: 404, message: 'Classe non trouvée' });

    const { data: schedule, error: dbError } = await supabase
      .from('fee_schedules')
      .insert({
        school_id: req.user.school_id,
        class_id,
        academic_year,
        label,
        amount,
        due_date: due_date || null,
        created_by: req.user.id,
      })
      .select()
      .single();
    if (dbError) throw dbError;

    const { data: students, error: studentsError } = await supabase
      .from('students')
      .select('id')
      .eq('school_id', req.user.school_id)
      .eq('class_id', class_id)
      .eq('is_active', true);
    if (studentsError) throw studentsError;

    let invoicesCreated = 0;
    if (students.length > 0) {
      const rows = students.map((s) => ({
        school_id: req.user.school_id,
        student_id: s.id,
        fee_schedule_id: schedule.id,
        label,
        amount_due: amount,
        due_date: due_date || null,
        academic_year,
      }));
      const { data: invoices, error: invoicesError } = await supabase.from('student_invoices').insert(rows).select();
      if (invoicesError) throw invoicesError;
      invoicesCreated = invoices.length;
    }

    return success(res, {
      statusCode: 201,
      message: 'Frais créés avec succès',
      data: { schedule, invoices_created: invoicesCreated },
    });
  } catch (err) {
    next(err);
  }
}

async function listFeeSchedules(req, res, next) {
  try {
    const { class_id, academic_year } = req.query;
    let query = supabase.from('fee_schedules').select('*').eq('school_id', req.user.school_id);
    if (class_id) query = query.eq('class_id', class_id);
    if (academic_year) query = query.eq('academic_year', academic_year);

    const { data, error: dbError } = await query.order('created_at', { ascending: false });
    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

async function listInvoices(req, res, next) {
  try {
    const { class_id, student_id, status } = req.query;

    let query = supabase
      .from('student_invoices')
      .select(
        '*, students(id, first_name, last_name, class_id), payments(id, amount, method, paid_at, note, paid_by_parent_name, created_at)'
      )
      .eq('school_id', req.user.school_id);
    if (student_id) query = query.eq('student_id', student_id);

    const { data, error: dbError } = await query.order('created_at', { ascending: false });
    if (dbError) throw dbError;

    let invoices = data.map(computeInvoice);
    if (class_id) invoices = invoices.filter((i) => i.students.class_id === class_id);
    if (status) invoices = invoices.filter((i) => i.status === status);

    return success(res, { data: invoices });
  } catch (err) {
    next(err);
  }
}

async function getInvoice(req, res, next) {
  try {
    const { data: invoice, error: dbError } = await supabase
      .from('student_invoices')
      .select(
        '*, students(id, first_name, last_name, class_id), payments(id, amount, method, paid_at, note, paid_by_parent_name, created_at)'
      )
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (dbError) throw dbError;
    if (!invoice) return error(res, { statusCode: 404, message: 'Facture non trouvée' });

    return success(res, { data: computeInvoice(invoice) });
  } catch (err) {
    next(err);
  }
}

async function createPayment(req, res, next) {
  try {
    const { amount, method, paid_at, note, paid_by_parent_id } = req.body;

    const { data: invoice, error: invoiceError } = await supabase
      .from('student_invoices')
      .select('*, payments(amount)')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (invoiceError) throw invoiceError;
    if (!invoice) return error(res, { statusCode: 404, message: 'Facture non trouvée' });

    const alreadyPaid = invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0);
    const remaining = Math.round((Number(invoice.amount_due) - alreadyPaid) * 100) / 100;
    if (Number(amount) > remaining + 0.01) {
      return error(res, {
        statusCode: 422,
        message: `Le montant dépasse le solde restant (${remaining} FCFA)`,
      });
    }

    let paidByParentName = null;
    if (paid_by_parent_id) {
      const { data: link } = await supabase
        .from('parent_students')
        .select('users(id, full_name)')
        .eq('parent_id', paid_by_parent_id)
        .eq('student_id', invoice.student_id)
        .maybeSingle();
      if (!link) {
        return error(res, { statusCode: 422, message: "Ce parent n'est pas associé à cet élève" });
      }
      paidByParentName = link.users.full_name;
    }

    const { data: payment, error: dbError } = await supabase
      .from('payments')
      .insert({
        school_id: req.user.school_id,
        invoice_id: invoice.id,
        amount,
        method: method || 'cash',
        paid_at: paid_at || new Date().toISOString().slice(0, 10),
        received_by: req.user.id,
        note: note || null,
        paid_by_parent_id: paid_by_parent_id || null,
        paid_by_parent_name: paidByParentName,
      })
      .select()
      .single();
    if (dbError) throw dbError;

    return success(res, { statusCode: 201, message: 'Paiement enregistré', data: payment });
  } catch (err) {
    next(err);
  }
}

async function getSummary(req, res, next) {
  try {
    const { data, error: dbError } = await supabase
      .from('student_invoices')
      .select('amount_due, due_date, payments(amount)')
      .eq('school_id', req.user.school_id);
    if (dbError) throw dbError;

    const today = new Date().toISOString().slice(0, 10);
    let totalDue = 0;
    let totalCollected = 0;
    let overdueCount = 0;

    for (const invoice of data) {
      const paid = invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0);
      const due = Number(invoice.amount_due);
      totalDue += due;
      totalCollected += paid;
      if (due - paid > 0.01 && invoice.due_date && invoice.due_date < today) overdueCount += 1;
    }

    const { data: recentPayments, error: recentError } = await supabase
      .from('payments')
      .select('id, amount, paid_at, method, student_invoices(label, students(first_name, last_name))')
      .eq('school_id', req.user.school_id)
      .order('created_at', { ascending: false })
      .limit(5);
    if (recentError) throw recentError;

    return success(res, {
      data: {
        total_due: Math.round(totalDue * 100) / 100,
        total_collected: Math.round(totalCollected * 100) / 100,
        total_pending: Math.round((totalDue - totalCollected) * 100) / 100,
        overdue_count: overdueCount,
        recent_payments: recentPayments,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getStudentInvoices(req, res, next) {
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
      .from('student_invoices')
      .select('*, payments(id, amount, method, paid_at)')
      .eq('student_id', student.id)
      .order('created_at', { ascending: false });
    if (dbError) throw dbError;

    return success(res, { data: data.map(computeInvoice) });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createFeeSchedule,
  listFeeSchedules,
  listInvoices,
  getInvoice,
  createPayment,
  getSummary,
  getStudentInvoices,
};
