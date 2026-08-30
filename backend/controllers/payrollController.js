const supabase = require('../config/supabase');
const { success, error } = require('../utils/response');
const { ROLES } = require('../config/constants');
const { computeSuggestedRetenues, computeSuggestedEmployerCharges } = require('../config/payrollTax');

function sumAmounts(items) {
  return Math.round((items || []).reduce((sum, item) => sum + Number(item.amount || 0), 0) * 100) / 100;
}

function computeTotals(gains, retenues, other_deductions, employer_charges) {
  const total_brut = sumAmounts(gains);
  const total_retenues = sumAmounts(retenues);
  const total_other_deductions = sumAmounts(other_deductions);
  const total_employer_charges = sumAmounts(employer_charges);
  const net_a_payer = Math.round((total_brut - total_retenues - total_other_deductions) * 100) / 100;
  return { total_brut, total_retenues, total_other_deductions, total_employer_charges, net_a_payer };
}

async function listStaffWithProfiles(req, res, next) {
  try {
    const { data: staff, error: staffError } = await supabase
      .from('users')
      .select('id, full_name, email, role')
      .eq('school_id', req.user.school_id)
      .in('role', [ROLES.ADMIN, ROLES.TEACHER])
      .eq('is_active', true)
      .order('full_name', { ascending: true });
    if (staffError) throw staffError;

    const { data: profiles, error: profilesError } = await supabase
      .from('staff_salary_profiles')
      .select('*')
      .eq('school_id', req.user.school_id);
    if (profilesError) throw profilesError;

    const profilesByStaffId = new Map(profiles.map((p) => [p.staff_id, p]));
    const data = staff.map((s) => ({ ...s, salary_profile: profilesByStaffId.get(s.id) || null }));

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

async function upsertSalaryProfile(req, res, next) {
  try {
    const { staff_id } = req.params;
    const { base_salary, transport_allowance, seniority_allowance, family_parts } = req.body;

    const { data: staff } = await supabase
      .from('users')
      .select('id')
      .eq('id', staff_id)
      .eq('school_id', req.user.school_id)
      .in('role', [ROLES.ADMIN, ROLES.TEACHER])
      .maybeSingle();
    if (!staff) return error(res, { statusCode: 404, message: 'Membre du staff non trouvé' });

    const { data: profile, error: dbError } = await supabase
      .from('staff_salary_profiles')
      .upsert(
        {
          school_id: req.user.school_id,
          staff_id,
          base_salary: base_salary || 0,
          transport_allowance: transport_allowance || 0,
          seniority_allowance: seniority_allowance || 0,
          family_parts: family_parts || 1,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'staff_id' }
      )
      .select()
      .single();
    if (dbError) throw dbError;

    return success(res, { message: 'Profil salarial enregistré', data: profile });
  } catch (err) {
    next(err);
  }
}

function defaultGainsFromProfile(profile) {
  const gains = [{ label: 'Salaire de base', amount: Number(profile.base_salary) || 0, taxable: true }];
  if (Number(profile.seniority_allowance) > 0) {
    gains.push({ label: "Prime d'ancienneté", amount: Number(profile.seniority_allowance), taxable: true });
  }
  if (Number(profile.transport_allowance) > 0) {
    gains.push({ label: 'Prime de transport', amount: Number(profile.transport_allowance), taxable: false });
  }
  return gains;
}

async function suggestPayslip(req, res, next) {
  try {
    const { staff_id } = req.params;

    const { data: profile } = await supabase
      .from('staff_salary_profiles')
      .select('*')
      .eq('staff_id', staff_id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!profile) {
      return error(res, { statusCode: 404, message: "Aucun profil salarial configuré pour cet employé" });
    }

    const gains = defaultGainsFromProfile(profile);
    const taxableBase = sumAmounts(gains.filter((g) => g.taxable));
    const { cnss, ifpp, irpp } = computeSuggestedRetenues({
      taxableBase,
      familyParts: profile.family_parts,
    });

    const retenues = [
      { label: 'Cotisation S.S.', amount: cnss },
      { label: 'IFPP', amount: ifpp },
      { label: 'IRPP', amount: irpp },
    ];

    const { cnss_employeur, acfpe_employeur } = computeSuggestedEmployerCharges({ taxableBase });
    const employer_charges = [
      { label: 'Cotisation CNSS employeur', amount: cnss_employeur },
      { label: 'Cotisation ACFPE employeur', amount: acfpe_employeur },
    ];

    return success(res, { data: { gains, retenues, other_deductions: [], employer_charges } });
  } catch (err) {
    next(err);
  }
}

async function createPayslip(req, res, next) {
  try {
    const { staff_id, period, gains, retenues, other_deductions, employer_charges } = req.body;

    const { data: staff } = await supabase
      .from('users')
      .select('id')
      .eq('id', staff_id)
      .eq('school_id', req.user.school_id)
      .in('role', [ROLES.ADMIN, ROLES.TEACHER])
      .maybeSingle();
    if (!staff) return error(res, { statusCode: 404, message: 'Membre du staff non trouvé' });

    const totals = computeTotals(gains, retenues, other_deductions, employer_charges);

    const { data: payslip, error: dbError } = await supabase
      .from('payslips')
      .insert({
        school_id: req.user.school_id,
        staff_id,
        period,
        gains: gains || [],
        retenues: retenues || [],
        other_deductions: other_deductions || [],
        employer_charges: employer_charges || [],
        ...totals,
        created_by: req.user.id,
      })
      .select()
      .single();

    if (dbError) {
      if (dbError.code === '23505') {
        return error(res, { statusCode: 409, message: 'Un bulletin existe déjà pour cet employé et cette période' });
      }
      throw dbError;
    }

    return success(res, { statusCode: 201, message: 'Bulletin de paie créé', data: payslip });
  } catch (err) {
    next(err);
  }
}

async function listPayslips(req, res, next) {
  try {
    const { staff_id, period } = req.query;

    let query = supabase
      .from('payslips')
      .select('*, users!payslips_staff_id_fkey(full_name, role)')
      .eq('school_id', req.user.school_id);

    if (staff_id) query = query.eq('staff_id', staff_id);
    if (period) query = query.eq('period', period);

    const { data, error: dbError } = await query.order('period', { ascending: false });
    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

async function getPayslip(req, res, next) {
  try {
    const { data: payslip, error: dbError } = await supabase
      .from('payslips')
      .select('*, users!payslips_staff_id_fkey(full_name, role, email)')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (dbError) throw dbError;
    if (!payslip) return error(res, { statusCode: 404, message: 'Bulletin non trouvé' });

    return success(res, { data: payslip });
  } catch (err) {
    next(err);
  }
}

async function updatePayslip(req, res, next) {
  try {
    const { data: existing } = await supabase
      .from('payslips')
      .select('id')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!existing) return error(res, { statusCode: 404, message: 'Bulletin non trouvé' });

    const { gains, retenues, other_deductions, employer_charges } = req.body;
    const updates = { updated_at: new Date().toISOString() };
    if (gains !== undefined) updates.gains = gains;
    if (retenues !== undefined) updates.retenues = retenues;
    if (other_deductions !== undefined) updates.other_deductions = other_deductions;
    if (employer_charges !== undefined) updates.employer_charges = employer_charges;

    if (gains !== undefined || retenues !== undefined || other_deductions !== undefined || employer_charges !== undefined) {
      const { data: current } = await supabase
        .from('payslips')
        .select('gains, retenues, other_deductions, employer_charges')
        .eq('id', req.params.id)
        .single();
      Object.assign(
        updates,
        computeTotals(
          gains !== undefined ? gains : current.gains,
          retenues !== undefined ? retenues : current.retenues,
          other_deductions !== undefined ? other_deductions : current.other_deductions,
          employer_charges !== undefined ? employer_charges : current.employer_charges
        )
      );
    }

    const { data: payslip, error: dbError } = await supabase
      .from('payslips')
      .update(updates)
      .eq('id', req.params.id)
      .select()
      .single();
    if (dbError) throw dbError;

    return success(res, { message: 'Bulletin mis à jour', data: payslip });
  } catch (err) {
    next(err);
  }
}

async function deletePayslip(req, res, next) {
  try {
    const { data, error: dbError } = await supabase
      .from('payslips')
      .delete()
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .select();
    if (dbError) throw dbError;
    if (!data || data.length === 0) return error(res, { statusCode: 404, message: 'Bulletin non trouvé' });

    return success(res, { message: 'Bulletin supprimé' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listStaffWithProfiles,
  upsertSalaryProfile,
  suggestPayslip,
  createPayslip,
  listPayslips,
  getPayslip,
  updatePayslip,
  deletePayslip,
};
