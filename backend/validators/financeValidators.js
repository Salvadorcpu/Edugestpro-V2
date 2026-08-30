const { body, param, query } = require('express-validator');

const createFeeScheduleValidator = [
  body('class_id').isUUID().withMessage('Identifiant de classe invalide'),
  body('academic_year').trim().notEmpty().withMessage("L'année scolaire est requise"),
  body('label').trim().notEmpty().withMessage('Le libellé est requis'),
  body('amount').isFloat({ gt: 0 }).withMessage('Le montant doit être supérieur à 0'),
  body('due_date').optional({ values: 'falsy' }).isISO8601().withMessage("Date d'échéance invalide"),
];

const listFeeSchedulesValidator = [
  query('class_id').optional().isUUID().withMessage('Identifiant de classe invalide'),
  query('academic_year').optional().trim(),
];

const idParamValidator = [param('id').isUUID().withMessage('Identifiant invalide')];

const listInvoicesValidator = [
  query('class_id').optional().isUUID().withMessage('Identifiant de classe invalide'),
  query('student_id').optional().isUUID().withMessage('Identifiant élève invalide'),
  query('status').optional().isIn(['pending', 'partial', 'paid', 'overdue']).withMessage('Statut invalide'),
];

const createPaymentValidator = [
  param('id').isUUID().withMessage('Identifiant de facture invalide'),
  body('amount').isFloat({ gt: 0 }).withMessage('Le montant doit être supérieur à 0'),
  body('method')
    .optional()
    .isIn(['cash', 'mobile_money', 'bank_transfer', 'other'])
    .withMessage('Moyen de paiement invalide'),
  body('paid_at').optional({ values: 'falsy' }).isISO8601().withMessage('Date de paiement invalide'),
  body('note').optional({ values: 'falsy' }).trim(),
  body('paid_by_parent_id').optional({ values: 'falsy' }).isUUID().withMessage('Identifiant parent invalide'),
];

const studentInvoicesValidator = [param('studentId').isUUID().withMessage('Identifiant élève invalide')];

module.exports = {
  createFeeScheduleValidator,
  listFeeSchedulesValidator,
  idParamValidator,
  listInvoicesValidator,
  createPaymentValidator,
  studentInvoicesValidator,
};
