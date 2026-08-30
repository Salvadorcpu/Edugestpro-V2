const { body, param, query } = require('express-validator');

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

const createSlotValidator = [
  body('class_id').isUUID().withMessage('Identifiant de classe invalide'),
  body('teacher_id').optional({ values: 'falsy' }).isUUID().withMessage('Identifiant enseignant invalide'),
  body('subject').optional({ values: 'falsy' }).trim(),
  body('day_of_week').isInt({ min: 1, max: 6 }).withMessage('Jour invalide (1 = lundi à 6 = samedi)'),
  body('start_time').matches(timePattern).withMessage('Heure de début invalide (HH:MM)'),
  body('end_time')
    .matches(timePattern)
    .withMessage('Heure de fin invalide (HH:MM)')
    .custom((value, { req }) => value > req.body.start_time)
    .withMessage("L'heure de fin doit être après l'heure de début"),
  body('room').optional({ values: 'falsy' }).trim(),
  body('is_break').optional().isBoolean().withMessage('Valeur invalide pour is_break'),
];

const idParamValidator = [param('id').isUUID().withMessage('Identifiant invalide')];

const listSlotsValidator = [query('class_id').optional().isUUID().withMessage('Identifiant de classe invalide')];

module.exports = { createSlotValidator, idParamValidator, listSlotsValidator };
