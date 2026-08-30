const { body, param, query } = require('express-validator');

const createEvaluationValidator = [
  body('class_id').isUUID().withMessage('Identifiant de classe invalide'),
  body('teacher_id').optional({ values: 'falsy' }).isUUID().withMessage('Identifiant enseignant invalide'),
  body('subject').trim().notEmpty().withMessage('La matière est requise'),
  body('title').trim().notEmpty().withMessage('Le titre est requis'),
  body('term').isIn(['1', '2', '3']).withMessage('Trimestre invalide (1, 2 ou 3)'),
  body('eval_date').isISO8601().withMessage("Date d'évaluation invalide"),
  body('max_score').optional().isFloat({ gt: 0 }).withMessage('La note maximale doit être supérieure à 0'),
  body('type').optional().isIn(['devoir', 'composition']).withMessage('Type invalide (devoir ou composition)'),
];

const updateEvaluationValidator = [
  param('id').isUUID().withMessage('Identifiant invalide'),
  body('subject').optional().trim().notEmpty().withMessage('La matière ne peut pas être vide'),
  body('title').optional().trim().notEmpty().withMessage('Le titre ne peut pas être vide'),
  body('term').optional().isIn(['1', '2', '3']).withMessage('Trimestre invalide (1, 2 ou 3)'),
  body('eval_date').optional().isISO8601().withMessage("Date d'évaluation invalide"),
  body('max_score').optional().isFloat({ gt: 0 }).withMessage('La note maximale doit être supérieure à 0'),
  body('type').optional().isIn(['devoir', 'composition']).withMessage('Type invalide (devoir ou composition)'),
];

const idParamValidator = [param('id').isUUID().withMessage('Identifiant invalide')];

const upsertGradesValidator = [
  param('id').isUUID().withMessage("Identifiant d'évaluation invalide"),
  body('grades').isArray({ min: 1 }).withMessage('La liste des notes est requise'),
  body('grades.*.student_id').isUUID().withMessage('Identifiant élève invalide'),
  body('grades.*.score').isFloat({ min: 0 }).withMessage('La note doit être un nombre positif'),
  body('grades.*.comment').optional({ values: 'falsy' }).trim(),
];

const listEvaluationsValidator = [
  query('class_id').optional().isUUID().withMessage('Identifiant de classe invalide'),
  query('term').optional().isIn(['1', '2', '3']).withMessage('Trimestre invalide (1, 2 ou 3)'),
  query('subject').optional().trim(),
];

const studentGradesValidator = [
  param('studentId').isUUID().withMessage('Identifiant élève invalide'),
  query('term').optional().isIn(['1', '2', '3']).withMessage('Trimestre invalide (1, 2 ou 3)'),
  query('subject').optional().trim(),
];

const bulletinValidator = [
  param('studentId').isUUID().withMessage('Identifiant élève invalide'),
  query('term').isIn(['1', '2', '3']).withMessage('Trimestre invalide (1, 2 ou 3)'),
];

module.exports = {
  createEvaluationValidator,
  updateEvaluationValidator,
  idParamValidator,
  upsertGradesValidator,
  listEvaluationsValidator,
  studentGradesValidator,
  bulletinValidator,
};
