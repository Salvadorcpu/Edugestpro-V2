const { body, param, query } = require('express-validator');

const staffIdParamValidator = [param('staff_id').isUUID().withMessage('Identifiant employé invalide')];

const salaryProfileValidator = [
  param('staff_id').isUUID().withMessage('Identifiant employé invalide'),
  body('base_salary').isFloat({ min: 0 }).withMessage('Le salaire de base doit être positif'),
  body('transport_allowance').optional().isFloat({ min: 0 }),
  body('seniority_allowance').optional().isFloat({ min: 0 }),
  body('family_parts').optional().isFloat({ min: 1 }).withMessage('Le nombre de parts doit être au moins 1'),
];

const lineItemsValidator = (field) => [
  body(field).optional().isArray().withMessage(`${field} doit être une liste`),
  body(`${field}.*.label`).if(body(field).exists()).trim().notEmpty().withMessage('Le libellé est requis'),
  body(`${field}.*.amount`).if(body(field).exists()).isFloat().withMessage('Le montant doit être un nombre'),
];

const createPayslipValidator = [
  body('staff_id').isUUID().withMessage('Identifiant employé invalide'),
  body('period')
    .matches(/^\d{4}-\d{2}$/)
    .withMessage('Période invalide (format AAAA-MM)'),
  ...lineItemsValidator('gains'),
  ...lineItemsValidator('retenues'),
  ...lineItemsValidator('other_deductions'),
  ...lineItemsValidator('employer_charges'),
];

const updatePayslipValidator = [
  param('id').isUUID().withMessage('Identifiant invalide'),
  ...lineItemsValidator('gains'),
  ...lineItemsValidator('retenues'),
  ...lineItemsValidator('other_deductions'),
  ...lineItemsValidator('employer_charges'),
];

const idParamValidator = [param('id').isUUID().withMessage('Identifiant invalide')];

const listPayslipsValidator = [
  query('staff_id').optional().isUUID().withMessage('Identifiant employé invalide'),
  query('period')
    .optional()
    .matches(/^\d{4}-\d{2}$/)
    .withMessage('Période invalide (format AAAA-MM)'),
];

module.exports = {
  staffIdParamValidator,
  salaryProfileValidator,
  createPayslipValidator,
  updatePayslipValidator,
  idParamValidator,
  listPayslipsValidator,
};
