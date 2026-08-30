const { body, param, query } = require('express-validator');

const createApplicantValidator = [
  body('first_name').trim().notEmpty().withMessage('Le prénom est requis'),
  body('last_name').trim().notEmpty().withMessage('Le nom est requis'),
  body('date_of_birth').optional({ values: 'falsy' }).isISO8601().withMessage('Date de naissance invalide'),
  body('gender').optional({ values: 'falsy' }).trim(),
  body('desired_class_id').optional({ values: 'falsy' }).isUUID().withMessage('Identifiant de classe invalide'),
  body('guardian_name').optional({ values: 'falsy' }).trim(),
  body('guardian_phone').optional({ values: 'falsy' }).trim(),
  body('guardian_email').optional({ values: 'falsy' }).isEmail().withMessage('Email du tuteur invalide'),
  body('notes').optional({ values: 'falsy' }).trim(),
];

const updateApplicantValidator = [
  param('id').isUUID().withMessage('Identifiant invalide'),
  body('first_name').optional().trim().notEmpty().withMessage('Le prénom ne peut pas être vide'),
  body('last_name').optional().trim().notEmpty().withMessage('Le nom ne peut pas être vide'),
  body('date_of_birth').optional({ values: 'falsy' }).isISO8601().withMessage('Date de naissance invalide'),
  body('gender').optional({ values: 'falsy' }).trim(),
  body('previous_school').optional({ values: 'falsy' }).trim(),
  body('previous_class').optional({ values: 'falsy' }).trim(),
  body('desired_class_id').optional({ values: 'falsy' }).isUUID().withMessage('Identifiant de classe invalide'),
  body('guardian_name').optional({ values: 'falsy' }).trim(),
  body('guardian_first_name').optional({ values: 'falsy' }).trim(),
  body('guardian_last_name').optional({ values: 'falsy' }).trim(),
  body('guardian_phone').optional({ values: 'falsy' }).trim(),
  body('guardian_email').optional({ values: 'falsy' }).isEmail().withMessage('Email du tuteur invalide'),
  body('guardian_address').optional({ values: 'falsy' }).trim(),
  body('guardian_relationship')
    .optional({ values: 'falsy' })
    .isIn(['pere', 'mere', 'tuteur'])
    .withMessage('Relation invalide (pere, mere ou tuteur)'),
  body('notes').optional({ values: 'falsy' }).trim(),
];

const idParamValidator = [param('id').isUUID().withMessage('Identifiant invalide')];

const decisionValidator = [
  param('id').isUUID().withMessage('Identifiant invalide'),
  body('status').isIn(['admitted', 'rejected']).withMessage('Statut invalide (admitted ou rejected)'),
  body('notes').optional({ values: 'falsy' }).trim(),
  body('rejection_reason')
    .if(body('status').equals('rejected'))
    .trim()
    .notEmpty()
    .withMessage('La raison du refus est requise'),
];

const listApplicantsValidator = [
  query('status').optional().isIn(['pending', 'admitted', 'rejected']).withMessage('Statut invalide'),
  query('desired_class_id').optional().isUUID().withMessage('Identifiant de classe invalide'),
];

const createTestValidator = [
  body('class_id').isUUID().withMessage('Identifiant de classe invalide'),
  body('title').trim().notEmpty().withMessage('Le titre est requis'),
  body('subject').optional({ values: 'falsy' }).trim(),
  body('test_date').isISO8601().withMessage('Date de test invalide'),
  body('max_score').optional().isFloat({ gt: 0 }).withMessage('La note maximale doit être supérieure à 0'),
];

const listTestsValidator = [query('class_id').optional().isUUID().withMessage('Identifiant de classe invalide')];

const upsertResultsValidator = [
  param('id').isUUID().withMessage('Identifiant de test invalide'),
  body('results').isArray({ min: 1 }).withMessage('La liste des résultats est requise'),
  body('results.*.applicant_id').isUUID().withMessage('Identifiant candidat invalide'),
  body('results.*.score').isFloat({ min: 0 }).withMessage('La note doit être un nombre positif'),
  body('results.*.comment').optional({ values: 'falsy' }).trim(),
];

const publicSlugValidator = [param('slug').trim().notEmpty().withMessage('École invalide')];

const publicApplyValidator = [
  param('slug').trim().notEmpty().withMessage('École invalide'),
  body('first_name').trim().notEmpty().withMessage('Le prénom est requis'),
  body('last_name').trim().notEmpty().withMessage('Le nom est requis'),
  body('gender').trim().notEmpty().withMessage('Le genre est requis'),
  body('date_of_birth').isISO8601().withMessage('Date de naissance invalide'),
  body('previous_school').optional({ values: 'falsy' }).trim(),
  body('previous_class').optional({ values: 'falsy' }).trim(),
  body('desired_class_id').optional({ values: 'falsy' }).isUUID().withMessage('Identifiant de classe invalide'),
  body('guardian_first_name').trim().notEmpty().withMessage('Le prénom du parent/tuteur est requis'),
  body('guardian_last_name').trim().notEmpty().withMessage('Le nom du parent/tuteur est requis'),
  body('guardian_phone').trim().notEmpty().withMessage('Le téléphone du parent/tuteur est requis'),
  body('guardian_email').isEmail().withMessage('Un email valide du parent/tuteur est requis'),
  body('guardian_address').trim().notEmpty().withMessage("L'adresse du parent/tuteur est requise"),
  body('guardian_relationship')
    .isIn(['pere', 'mere', 'tuteur'])
    .withMessage('Relation invalide (pere, mere ou tuteur)'),
  body('notes').optional({ values: 'falsy' }).trim(),
];

module.exports = {
  createApplicantValidator,
  updateApplicantValidator,
  idParamValidator,
  decisionValidator,
  listApplicantsValidator,
  createTestValidator,
  listTestsValidator,
  upsertResultsValidator,
  publicSlugValidator,
  publicApplyValidator,
};
