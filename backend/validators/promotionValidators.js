const { body, query, param } = require('express-validator');

const candidatesValidator = [query('class_id').isUUID().withMessage('Identifiant de classe invalide')];

const applyPromotionsValidator = [
  body('from_class_id').isUUID().withMessage('Identifiant de classe invalide'),
  body('decisions').isArray({ min: 1 }).withMessage('La liste des décisions est requise'),
  body('decisions.*.student_id').isUUID().withMessage('Identifiant élève invalide'),
  body('decisions.*.decision')
    .isIn(['promoted', 'repeated', 'withdrawn'])
    .withMessage('Décision invalide (promoted, repeated ou withdrawn)'),
  body('decisions.*.to_class_id').optional({ values: 'falsy' }).isUUID().withMessage('Identifiant de classe invalide'),
  body('decisions.*.notes').optional({ values: 'falsy' }).trim(),
];

const studentIdParamValidator = [param('studentId').isUUID().withMessage('Identifiant élève invalide')];

module.exports = { candidatesValidator, applyPromotionsValidator, studentIdParamValidator };
