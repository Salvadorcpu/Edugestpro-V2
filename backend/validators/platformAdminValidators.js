const { body, param } = require('express-validator');

const createAdminValidator = [
  body('full_name').trim().notEmpty().withMessage('Le nom complet est requis'),
  body('email').isEmail().withMessage('Email invalide').normalizeEmail(),
  body('password').isLength({ min: 8 }).withMessage('Le mot de passe doit contenir au moins 8 caractères'),
];

const updateAdminStatusValidator = [
  param('id').isUUID().withMessage('Identifiant invalide'),
  body('is_active').isBoolean().withMessage('is_active doit être un booléen'),
];

module.exports = { createAdminValidator, updateAdminStatusValidator };
