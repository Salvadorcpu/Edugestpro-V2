const { body, param } = require('express-validator');

const createClassValidator = [
  body('name').trim().notEmpty().withMessage('Le nom de la classe est requis'),
  body('level').optional({ values: 'falsy' }).trim(),
  body('academic_year').trim().notEmpty().withMessage("L'année scolaire est requise"),
];

const updateClassValidator = [
  param('id').isUUID().withMessage('Identifiant invalide'),
  body('name').optional().trim().notEmpty().withMessage('Le nom de la classe ne peut pas être vide'),
  body('level').optional({ values: 'falsy' }).trim(),
  body('academic_year').optional().trim().notEmpty().withMessage("L'année scolaire ne peut pas être vide"),
];

const idParamValidator = [param('id').isUUID().withMessage('Identifiant invalide')];

const assignTeacherValidator = [
  param('id').isUUID().withMessage('Identifiant de classe invalide'),
  body('teacher_id').isUUID().withMessage('Identifiant enseignant invalide'),
  body('subject').optional({ values: 'falsy' }).trim(),
  body('coefficient').optional().isFloat({ gt: 0 }).withMessage('Le coefficient doit être supérieur à 0'),
];

const unassignTeacherValidator = [
  param('id').isUUID().withMessage('Identifiant de classe invalide'),
  param('teacherId').isUUID().withMessage('Identifiant enseignant invalide'),
];

const updateTeacherAssignmentValidator = [
  param('id').isUUID().withMessage('Identifiant de classe invalide'),
  param('teacherId').isUUID().withMessage('Identifiant enseignant invalide'),
  body('coefficient').isFloat({ gt: 0 }).withMessage('Le coefficient doit être supérieur à 0'),
];

module.exports = {
  createClassValidator,
  updateClassValidator,
  idParamValidator,
  assignTeacherValidator,
  unassignTeacherValidator,
  updateTeacherAssignmentValidator,
};
