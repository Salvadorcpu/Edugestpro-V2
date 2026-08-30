const bcrypt = require('bcryptjs');
const supabase = require('../config/supabase');
const { success, error } = require('../utils/response');
const { ROLES } = require('../config/constants');
const { generateTempPassword } = require('../utils/password');
const { uploadBuffer, withSignedUrls } = require('../config/storage');
const { generateMatricule } = require('./studentController');

const SALT_ROUNDS = 10;

function sanitizeUser(user) {
  const { password_hash, ...rest } = user;
  return rest;
}

const RELATIONSHIP_LABELS = { pere: 'Père', mere: 'Mère', tuteur: 'Tuteur/Tutrice' };

function guardianFullName(applicant) {
  const parts = [applicant.guardian_first_name, applicant.guardian_last_name].filter(Boolean);
  if (parts.length > 0) return parts.join(' ');
  return applicant.guardian_name || `${applicant.first_name} ${applicant.last_name} (tuteur)`;
}

async function convertApplicantToStudent(applicant, schoolId) {
  const enrollmentDate = new Date().toISOString().slice(0, 10);
  const matricule = await generateMatricule(schoolId, enrollmentDate);

  const { data: student, error: studentError } = await supabase
    .from('students')
    .insert({
      school_id: schoolId,
      class_id: applicant.desired_class_id,
      first_name: applicant.first_name,
      last_name: applicant.last_name,
      date_of_birth: applicant.date_of_birth,
      gender: applicant.gender,
      enrollment_date: enrollmentDate,
      matricule,
    })
    .select()
    .single();
  if (studentError) throw studentError;

  let parent = null;
  let temporaryPassword = null;

  if (applicant.guardian_email) {
    const { data: existingParent } = await supabase
      .from('users')
      .select('*')
      .eq('email', applicant.guardian_email)
      .eq('school_id', schoolId)
      .maybeSingle();

    if (existingParent) {
      parent = existingParent;
    } else {
      temporaryPassword = generateTempPassword();
      const password_hash = await bcrypt.hash(temporaryPassword, SALT_ROUNDS);

      const { data: newParent, error: parentError } = await supabase
        .from('users')
        .insert({
          school_id: schoolId,
          full_name: guardianFullName(applicant),
          email: applicant.guardian_email,
          password_hash,
          role: ROLES.PARENT,
          phone: applicant.guardian_phone || null,
          must_change_password: true,
        })
        .select()
        .single();
      if (parentError) throw parentError;
      parent = newParent;
    }

    const { error: linkError } = await supabase.from('parent_students').insert({
      parent_id: parent.id,
      student_id: student.id,
      relationship: RELATIONSHIP_LABELS[applicant.guardian_relationship] || 'Tuteur/Tutrice',
    });
    if (linkError) throw linkError;
  }

  const { data: updatedApplicant, error: applicantUpdateError } = await supabase
    .from('applicants')
    .update({ converted_student_id: student.id, updated_at: new Date().toISOString() })
    .eq('id', applicant.id)
    .select()
    .single();
  if (applicantUpdateError) throw applicantUpdateError;

  return { applicant: updatedApplicant, student, parent, temporaryPassword };
}

async function createApplicant(req, res, next) {
  try {
    const {
      first_name,
      last_name,
      date_of_birth,
      gender,
      desired_class_id,
      guardian_name,
      guardian_phone,
      guardian_email,
      notes,
    } = req.body;

    if (desired_class_id) {
      const { data: klass } = await supabase
        .from('classes')
        .select('id')
        .eq('id', desired_class_id)
        .eq('school_id', req.user.school_id)
        .maybeSingle();
      if (!klass) return error(res, { statusCode: 404, message: 'Classe non trouvée' });
    }

    const { data: applicant, error: dbError } = await supabase
      .from('applicants')
      .insert({
        school_id: req.user.school_id,
        first_name,
        last_name,
        date_of_birth: date_of_birth || null,
        gender: gender || null,
        desired_class_id: desired_class_id || null,
        guardian_name: guardian_name || null,
        guardian_phone: guardian_phone || null,
        guardian_email: guardian_email || null,
        notes: notes || null,
      })
      .select()
      .single();

    if (dbError) throw dbError;

    return success(res, { statusCode: 201, message: 'Candidat enregistré avec succès', data: applicant });
  } catch (err) {
    next(err);
  }
}

async function listApplicants(req, res, next) {
  try {
    const { status, desired_class_id } = req.query;

    let query = supabase
      .from('applicants')
      .select('*, applicant_documents(id, label, file_url, created_at)')
      .eq('school_id', req.user.school_id);
    if (status) query = query.eq('status', status);
    if (desired_class_id) query = query.eq('desired_class_id', desired_class_id);

    const { data, error: dbError } = await query.order('created_at', { ascending: false });
    if (dbError) throw dbError;

    const withDocs = await Promise.all(
      data.map(async (applicant) => ({
        ...applicant,
        applicant_documents: await withSignedUrls('documents', applicant.applicant_documents),
      }))
    );

    return success(res, { data: withDocs });
  } catch (err) {
    next(err);
  }
}

async function getApplicant(req, res, next) {
  try {
    const { data: applicant, error: dbError } = await supabase
      .from('applicants')
      .select('*, applicant_documents(id, label, file_url, created_at)')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();

    if (dbError) throw dbError;
    if (!applicant) return error(res, { statusCode: 404, message: 'Candidat non trouvé' });

    applicant.applicant_documents = await withSignedUrls('documents', applicant.applicant_documents);

    return success(res, { data: applicant });
  } catch (err) {
    next(err);
  }
}

async function updateApplicant(req, res, next) {
  try {
    const { data: applicant, error: fetchError } = await supabase
      .from('applicants')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (fetchError) throw fetchError;
    if (!applicant) return error(res, { statusCode: 404, message: 'Candidat non trouvé' });

    const {
      first_name,
      last_name,
      date_of_birth,
      gender,
      previous_school,
      previous_class,
      desired_class_id,
      guardian_name,
      guardian_first_name,
      guardian_last_name,
      guardian_phone,
      guardian_email,
      guardian_address,
      guardian_relationship,
      notes,
    } = req.body;

    if (desired_class_id) {
      const { data: klass } = await supabase
        .from('classes')
        .select('id')
        .eq('id', desired_class_id)
        .eq('school_id', req.user.school_id)
        .maybeSingle();
      if (!klass) return error(res, { statusCode: 404, message: 'Classe non trouvée' });
    }

    const updates = { updated_at: new Date().toISOString() };
    if (first_name !== undefined) updates.first_name = first_name;
    if (last_name !== undefined) updates.last_name = last_name;
    if (date_of_birth !== undefined) updates.date_of_birth = date_of_birth;
    if (gender !== undefined) updates.gender = gender;
    if (previous_school !== undefined) updates.previous_school = previous_school;
    if (previous_class !== undefined) updates.previous_class = previous_class;
    if (desired_class_id !== undefined) updates.desired_class_id = desired_class_id;
    if (guardian_name !== undefined) updates.guardian_name = guardian_name;
    if (guardian_first_name !== undefined) updates.guardian_first_name = guardian_first_name;
    if (guardian_last_name !== undefined) updates.guardian_last_name = guardian_last_name;
    if (guardian_phone !== undefined) updates.guardian_phone = guardian_phone;
    if (guardian_email !== undefined) updates.guardian_email = guardian_email;
    if (guardian_address !== undefined) updates.guardian_address = guardian_address;
    if (guardian_relationship !== undefined) updates.guardian_relationship = guardian_relationship;
    if (notes !== undefined) updates.notes = notes;

    const { data: updated, error: dbError } = await supabase
      .from('applicants')
      .update(updates)
      .eq('id', applicant.id)
      .select()
      .single();

    if (dbError) throw dbError;

    return success(res, { message: 'Candidat mis à jour', data: updated });
  } catch (err) {
    next(err);
  }
}

async function decideApplicant(req, res, next) {
  try {
    const { status, notes, rejection_reason } = req.body;

    const { data: applicant, error: fetchError } = await supabase
      .from('applicants')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (fetchError) throw fetchError;
    if (!applicant) return error(res, { statusCode: 404, message: 'Candidat non trouvé' });

    const updates = { status, updated_at: new Date().toISOString() };
    if (notes !== undefined) updates.notes = notes;
    if (status === 'rejected') {
      updates.rejection_reason = rejection_reason;
    } else if (status === 'admitted') {
      updates.rejection_reason = null;
    }

    const { data: updated, error: dbError } = await supabase
      .from('applicants')
      .update(updates)
      .eq('id', applicant.id)
      .select()
      .single();

    if (dbError) throw dbError;

    if (status === 'admitted' && !applicant.converted_student_id) {
      const conversion = await convertApplicantToStudent(updated, req.user.school_id);
      return success(res, {
        message: 'Candidat admis — compte élève et parent créés',
        data: {
          applicant: conversion.applicant,
          student: conversion.student,
          parent: conversion.parent ? sanitizeUser(conversion.parent) : null,
          temporary_password: conversion.temporaryPassword,
        },
      });
    }

    const message = status === 'admitted' ? 'Candidat admis' : 'Candidat refusé';
    return success(res, { message, data: { applicant: updated, student: null, parent: null, temporary_password: null } });
  } catch (err) {
    next(err);
  }
}

async function convertApplicant(req, res, next) {
  try {
    const { data: applicant, error: fetchError } = await supabase
      .from('applicants')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (fetchError) throw fetchError;
    if (!applicant) return error(res, { statusCode: 404, message: 'Candidat non trouvé' });

    if (applicant.status !== 'admitted') {
      return error(res, { statusCode: 422, message: "Le candidat doit d'abord être admis" });
    }
    if (applicant.converted_student_id) {
      return error(res, { statusCode: 409, message: 'Ce candidat a déjà été converti en élève' });
    }

    const conversion = await convertApplicantToStudent(applicant, req.user.school_id);

    return success(res, {
      statusCode: 201,
      message: 'Candidat converti en élève avec succès',
      data: {
        applicant: conversion.applicant,
        student: conversion.student,
        parent: conversion.parent ? sanitizeUser(conversion.parent) : null,
        temporary_password: conversion.temporaryPassword,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getApplicantResults(req, res, next) {
  try {
    const { data: applicant, error: fetchError } = await supabase
      .from('applicants')
      .select('id')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (fetchError) throw fetchError;
    if (!applicant) return error(res, { statusCode: 404, message: 'Candidat non trouvé' });

    const { data, error: dbError } = await supabase
      .from('admission_results')
      .select('id, score, comment, created_at, admission_tests(id, title, subject, test_date, max_score, class_id)')
      .eq('applicant_id', applicant.id);

    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

async function createTest(req, res, next) {
  try {
    const { class_id, title, subject, test_date, max_score } = req.body;

    const { data: klass } = await supabase
      .from('classes')
      .select('id')
      .eq('id', class_id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!klass) return error(res, { statusCode: 404, message: 'Classe non trouvée' });

    const { data: test, error: dbError } = await supabase
      .from('admission_tests')
      .insert({
        school_id: req.user.school_id,
        class_id,
        title,
        subject: subject || null,
        test_date,
        max_score: max_score || 20,
        created_by: req.user.id,
      })
      .select()
      .single();

    if (dbError) throw dbError;

    return success(res, { statusCode: 201, message: 'Test créé avec succès', data: test });
  } catch (err) {
    next(err);
  }
}

async function listTests(req, res, next) {
  try {
    const { class_id } = req.query;

    let query = supabase.from('admission_tests').select('*').eq('school_id', req.user.school_id);
    if (class_id) query = query.eq('class_id', class_id);

    const { data, error: dbError } = await query.order('test_date', { ascending: false });
    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

async function getTest(req, res, next) {
  try {
    const { data: test, error: dbError } = await supabase
      .from('admission_tests')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();

    if (dbError) throw dbError;
    if (!test) return error(res, { statusCode: 404, message: 'Test non trouvé' });

    return success(res, { data: test });
  } catch (err) {
    next(err);
  }
}

async function upsertResults(req, res, next) {
  try {
    const { results } = req.body;

    const { data: test, error: testError } = await supabase
      .from('admission_tests')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (testError) throw testError;
    if (!test) return error(res, { statusCode: 404, message: 'Test non trouvé' });

    const overMax = results.filter((r) => Number(r.score) > Number(test.max_score));
    if (overMax.length > 0) {
      return error(res, {
        statusCode: 422,
        message: `Une ou plusieurs notes dépassent le maximum (${test.max_score})`,
      });
    }

    const applicantIds = [...new Set(results.map((r) => r.applicant_id))];
    const { data: validApplicants, error: applicantsError } = await supabase
      .from('applicants')
      .select('id')
      .eq('school_id', req.user.school_id)
      .in('id', applicantIds);
    if (applicantsError) throw applicantsError;

    const validIds = new Set(validApplicants.map((a) => a.id));
    const invalid = applicantIds.filter((id) => !validIds.has(id));
    if (invalid.length > 0) {
      return error(res, { statusCode: 422, message: 'Un ou plusieurs candidats sont invalides' });
    }

    const rows = results.map((r) => ({
      test_id: test.id,
      applicant_id: r.applicant_id,
      score: r.score,
      comment: r.comment || null,
      updated_at: new Date().toISOString(),
    }));

    const { data, error: dbError } = await supabase
      .from('admission_results')
      .upsert(rows, { onConflict: 'test_id,applicant_id' })
      .select();

    if (dbError) throw dbError;

    return success(res, { message: 'Résultats enregistrés', data });
  } catch (err) {
    next(err);
  }
}

async function getTestResults(req, res, next) {
  try {
    const { data: test, error: testError } = await supabase
      .from('admission_tests')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (testError) throw testError;
    if (!test) return error(res, { statusCode: 404, message: 'Test non trouvé' });

    const { data, error: dbError } = await supabase
      .from('admission_results')
      .select('*, applicants(id, first_name, last_name)')
      .eq('test_id', test.id);

    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

async function getPublicClasses(req, res, next) {
  try {
    const { data: school } = await supabase
      .from('schools')
      .select('id, is_active')
      .eq('slug', req.params.slug)
      .maybeSingle();
    if (!school || !school.is_active) return error(res, { statusCode: 404, message: 'École non trouvée' });

    const { data, error: dbError } = await supabase
      .from('classes')
      .select('id, name')
      .eq('school_id', school.id)
      .order('name');
    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

async function publicApply(req, res, next) {
  try {
    const { data: school } = await supabase
      .from('schools')
      .select('id, is_active')
      .eq('slug', req.params.slug)
      .maybeSingle();
    if (!school || !school.is_active) return error(res, { statusCode: 404, message: 'École non trouvée' });

    const {
      first_name,
      last_name,
      date_of_birth,
      gender,
      previous_school,
      previous_class,
      desired_class_id,
      guardian_first_name,
      guardian_last_name,
      guardian_phone,
      guardian_email,
      guardian_address,
      guardian_relationship,
      notes,
    } = req.body;

    if (desired_class_id) {
      const { data: klass } = await supabase
        .from('classes')
        .select('id')
        .eq('id', desired_class_id)
        .eq('school_id', school.id)
        .maybeSingle();
      if (!klass) return error(res, { statusCode: 404, message: 'Classe non trouvée' });
    }

    const { data: applicant, error: dbError } = await supabase
      .from('applicants')
      .insert({
        school_id: school.id,
        first_name,
        last_name,
        date_of_birth,
        gender,
        previous_school: previous_school || null,
        previous_class: previous_class || null,
        desired_class_id: desired_class_id || null,
        guardian_name: `${guardian_first_name} ${guardian_last_name}`,
        guardian_first_name,
        guardian_last_name,
        guardian_phone,
        guardian_email,
        guardian_address,
        guardian_relationship,
        notes: notes || null,
      })
      .select()
      .single();
    if (dbError) throw dbError;

    const DOCUMENT_LABELS = {
      birth_certificate: 'Acte de naissance',
      previous_report_card: 'Bulletin précédent',
      id_photo: "Photo d'identité",
    };
    const filesByField = req.files || {};
    const rows = [];
    for (const [field, label] of Object.entries(DOCUMENT_LABELS)) {
      const file = filesByField[field]?.[0];
      if (!file) continue;
      rows.push({ applicant_id: applicant.id, label, file_url: await uploadBuffer('documents', file) });
    }
    if (rows.length > 0) {
      const { error: docsError } = await supabase.from('applicant_documents').insert(rows);
      if (docsError) throw docsError;
    }

    return success(res, {
      statusCode: 201,
      message: 'Candidature envoyée avec succès. Nous vous contacterons prochainement.',
      data: { id: applicant.id },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createApplicant,
  listApplicants,
  getApplicant,
  updateApplicant,
  decideApplicant,
  convertApplicant,
  getApplicantResults,
  createTest,
  listTests,
  getTest,
  upsertResults,
  getTestResults,
  getPublicClasses,
  publicApply,
};
