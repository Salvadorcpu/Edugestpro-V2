const { body, param, query } = require('express-validator');

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

const createSessionValidator = [
  body('class_id').isUUID().withMessage('Identifiant de classe invalide'),
  body('teacher_id').optional({ values: 'falsy' }).isUUID().withMessage('Identifiant enseignant invalide'),
  body('subject').optional({ values: 'falsy' }).trim(),
  body('session_date').isISO8601().withMessage('Date de session invalide'),
  body('start_time').optional({ values: 'falsy' }).matches(timePattern).withMessage('Heure de début invalide (HH:MM)'),
  body('end_time').optional({ values: 'falsy' }).matches(timePattern).withMessage('Heure de fin invalide (HH:MM)'),
];

const idParamValidator = [param('id').isUUID().withMessage('Identifiant invalide')];

const upsertRecordsValidator = [
  param('id').isUUID().withMessage('Identifiant de session invalide'),
  body('records').isArray({ min: 1 }).withMessage('La liste des présences est requise'),
  body('records.*.student_id').isUUID().withMessage('Identifiant élève invalide'),
  body('records.*.status')
    .isIn(['present', 'absent', 'late', 'excused'])
    .withMessage('Statut invalide (present, absent, late, excused)'),
  body('records.*.note').optional({ values: 'falsy' }).trim(),
];

const listSessionsValidator = [
  query('class_id').optional().isUUID().withMessage('Identifiant de classe invalide'),
  query('date').optional().isISO8601().withMessage('Date invalide'),
];

const studentHistoryValidator = [
  param('studentId').isUUID().withMessage('Identifiant élève invalide'),
  query('from').optional().isISO8601().withMessage('Date de début invalide'),
  query('to').optional().isISO8601().withMessage('Date de fin invalide'),
];

module.exports = {
  createSessionValidator,
  idParamValidator,
  upsertRecordsValidator,
  listSessionsValidator,
  studentHistoryValidator,
};
