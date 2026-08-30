const { body } = require('express-validator');

const loginValidator = [
  body('email').isEmail().withMessage('Email invalide').normalizeEmail(),
  body('password').notEmpty().withMessage('Le mot de passe est requis'),
];

const updatePasswordValidator = [
  body('current_password').notEmpty().withMessage('Le mot de passe actuel est requis'),
  body('new_password').isLength({ min: 8 }).withMessage('Le nouveau mot de passe doit contenir au moins 8 caractères'),
];

const forgotPasswordValidator = [body('email').isEmail().withMessage('Email invalide').normalizeEmail()];

const resetPasswordValidator = [
  body('token').notEmpty().withMessage('Token requis'),
  body('new_password').isLength({ min: 8 }).withMessage('Le nouveau mot de passe doit contenir au moins 8 caractères'),
];

module.exports = {
  loginValidator,
  updatePasswordValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
};
