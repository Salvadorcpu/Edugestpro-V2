const { body, param } = require('express-validator');

const slugParamValidator = [param('slug').trim().notEmpty().withMessage('Identifiant invalide')];

const createSchoolValidator = [
  body('school_name').trim().notEmpty().withMessage("Le nom de l'école est requis"),
  body('school_email').optional({ values: 'falsy' }).isEmail().withMessage("Email de l'école invalide"),
  body('school_phone').optional({ values: 'falsy' }).trim(),
  body('school_address').optional({ values: 'falsy' }).trim(),
  body('admin_full_name').trim().notEmpty().withMessage("Le nom complet de l'administrateur est requis"),
  body('admin_email').isEmail().withMessage('Email administrateur invalide').normalizeEmail(),
];

const updateBrandingValidator = [
  body('primary_color')
    .optional({ values: 'falsy' })
    .matches(/^#[0-9a-fA-F]{6}$/)
    .withMessage('Couleur primaire invalide'),
  body('secondary_color')
    .optional({ values: 'falsy' })
    .matches(/^#[0-9a-fA-F]{6}$/)
    .withMessage('Couleur secondaire invalide'),
  body('welcome_message').optional({ values: 'falsy' }).trim(),
  body('browser_title').optional({ values: 'falsy' }).trim().isLength({ max: 60 }).withMessage("Titre d'onglet trop long"),
  body('font_family')
    .optional({ values: 'falsy' })
    .isIn(['default', 'inter', 'poppins', 'nunito', 'merriweather', 'roboto-slab'])
    .withMessage('Police invalide'),
  body('slug')
    .optional({ values: 'falsy' })
    .trim()
    .matches(/^[a-z0-9-]+$/)
    .withMessage('Identifiant invalide (lettres minuscules, chiffres, tirets)'),
];

const updateSchoolStatusValidator = [
  param('id').isUUID().withMessage('Identifiant invalide'),
  body('is_active').isBoolean().withMessage('is_active doit être un booléen'),
];

const resetAdminPasswordValidator = [
  param('id').isUUID().withMessage('Identifiant invalide'),
  body('new_password').isLength({ min: 8 }).withMessage('Le mot de passe doit contenir au moins 8 caractères'),
];

module.exports = {
  slugParamValidator,
  updateBrandingValidator,
  createSchoolValidator,
  updateSchoolStatusValidator,
  resetAdminPasswordValidator,
};
