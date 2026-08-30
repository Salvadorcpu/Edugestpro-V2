const { body, param } = require('express-validator');

const createAnnouncementValidator = [
  body('title').trim().notEmpty().withMessage('Le titre est requis'),
  body('content').trim().notEmpty().withMessage('Le contenu est requis'),
  body('audience').optional().isIn(['all', 'teacher', 'parent']).withMessage('Public cible invalide'),
];

const idParamValidator = [param('id').isUUID().withMessage('Identifiant invalide')];

module.exports = { createAnnouncementValidator, idParamValidator };
