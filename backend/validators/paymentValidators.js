const { body, param } = require('express-validator');

const initiatePaymentValidator = [body('invoice_id').isUUID().withMessage('Identifiant de facture invalide')];

const transactionIdParamValidator = [param('id').isUUID().withMessage('Identifiant invalide')];

module.exports = { initiatePaymentValidator, transactionIdParamValidator };
