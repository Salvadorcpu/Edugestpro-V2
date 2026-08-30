const { body, param } = require('express-validator');
const { ROLES } = require('../config/constants');

const createStaffValidator = [
  body('full_name').trim().notEmpty().withMessage('Le nom complet est requis'),
  body('email').isEmail().withMessage('Email invalide').normalizeEmail(),
  body('role').isIn([ROLES.TEACHER, ROLES.PARENT]).withMessage('Le rôle doit être "teacher" ou "parent"'),
  body('phone').optional({ values: 'falsy' }).trim(),
];

const updateStaffValidator = [
  param('id').isUUID().withMessage('Identifiant invalide'),
  body('full_name').optional().trim().notEmpty().withMessage('Le nom complet ne peut pas être vide'),
  body('phone').optional({ values: 'falsy' }).trim(),
  body('is_active').optional().isBoolean().withMessage('is_active doit être un booléen'),
  body('password')
    .optional({ values: 'falsy' })
    .isLength({ min: 8 })
    .withMessage('Le mot de passe doit contenir au moins 8 caractères'),
];

const idParamValidator = [param('id').isUUID().withMessage('Identifiant invalide')];

module.exports = { createStaffValidator, updateStaffValidator, idParamValidator };
