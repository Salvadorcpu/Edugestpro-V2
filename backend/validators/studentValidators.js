const { body, param } = require('express-validator');

const createStudentValidator = [
  body('first_name').trim().notEmpty().withMessage('Le prénom est requis'),
  body('last_name').trim().notEmpty().withMessage('Le nom est requis'),
  body('date_of_birth').optional({ values: 'falsy' }).isISO8601().withMessage('Date de naissance invalide'),
  body('gender').optional({ values: 'falsy' }).trim(),
  body('class_id').optional({ values: 'falsy' }).isUUID().withMessage('Identifiant de classe invalide'),
  body('enrollment_date').optional({ values: 'falsy' }).isISO8601().withMessage("Date d'inscription invalide"),
];

const updateStudentValidator = [
  param('id').isUUID().withMessage('Identifiant invalide'),
  body('first_name').optional().trim().notEmpty().withMessage('Le prénom ne peut pas être vide'),
  body('last_name').optional().trim().notEmpty().withMessage('Le nom ne peut pas être vide'),
  body('date_of_birth').optional({ values: 'falsy' }).isISO8601().withMessage('Date de naissance invalide'),
  body('gender').optional({ values: 'falsy' }).trim(),
  body('class_id').optional({ values: 'falsy' }).isUUID().withMessage('Identifiant de classe invalide'),
  body('is_active').optional().isBoolean().withMessage('is_active doit être un booléen'),
];

const idParamValidator = [param('id').isUUID().withMessage('Identifiant invalide')];

const linkParentValidator = [
  param('id').isUUID().withMessage('Identifiant élève invalide'),
  body('parent_id').isUUID().withMessage('Identifiant parent invalide'),
  body('relationship').optional({ values: 'falsy' }).trim(),
];

const unlinkParentValidator = [
  param('id').isUUID().withMessage('Identifiant élève invalide'),
  param('parentId').isUUID().withMessage('Identifiant parent invalide'),
];

const docParamValidator = [
  param('id').isUUID().withMessage('Identifiant élève invalide'),
  param('docId').isUUID().withMessage('Identifiant document invalide'),
];

module.exports = {
  createStudentValidator,
  updateStudentValidator,
  idParamValidator,
  linkParentValidator,
  unlinkParentValidator,
  docParamValidator,
};
