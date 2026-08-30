const { body, param, query } = require('express-validator');

const createItemValidator = [
  body('name').trim().notEmpty().withMessage("Le nom de l'article est requis"),
  body('category').optional({ values: 'falsy' }).trim(),
  body('unit').optional({ values: 'falsy' }).trim(),
  body('quantity').optional().isFloat({ min: 0 }).withMessage('La quantité doit être positive'),
  body('min_threshold').optional().isFloat({ min: 0 }).withMessage('Le seuil minimum doit être positif'),
  body('notes').optional({ values: 'falsy' }).trim(),
];

const updateItemValidator = [
  param('id').isUUID().withMessage('Identifiant invalide'),
  body('name').optional().trim().notEmpty().withMessage("Le nom de l'article ne peut pas être vide"),
  body('category').optional({ values: 'falsy' }).trim(),
  body('unit').optional({ values: 'falsy' }).trim(),
  body('min_threshold').optional().isFloat({ min: 0 }).withMessage('Le seuil minimum doit être positif'),
  body('notes').optional({ values: 'falsy' }).trim(),
];

const idParamValidator = [param('id').isUUID().withMessage('Identifiant invalide')];

const createMovementValidator = [
  param('id').isUUID().withMessage('Identifiant invalide'),
  body('type').isIn(['in', 'out']).withMessage('Type invalide (in ou out)'),
  body('quantity').isFloat({ gt: 0 }).withMessage('La quantité doit être supérieure à 0'),
  body('reason').optional({ values: 'falsy' }).trim(),
];

const listItemsValidator = [query('low_stock').optional().isIn(['true', 'false']).withMessage('Filtre invalide')];

module.exports = {
  createItemValidator,
  updateItemValidator,
  idParamValidator,
  createMovementValidator,
  listItemsValidator,
};
