const express = require('express');
const router = express.Router();

const {
  initiateOrangeMoneyPayment,
  getPaymentTransactionStatus,
  handleOrangeMoneyWebhook,
} = require('../controllers/paymentController');
const { initiatePaymentValidator, transactionIdParamValidator } = require('../validators/paymentValidators');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

// Called directly by Orange Money's servers — must stay outside `authenticate`.
router.post('/orange-money/webhook', handleOrangeMoneyWebhook);

router.use(authenticate);

router.post(
  '/orange-money/initiate',
  authorize(ROLES.PARENT),
  initiatePaymentValidator,
  validate,
  initiateOrangeMoneyPayment
);
router.get(
  '/orange-money/:id/status',
  authorize(ROLES.PARENT),
  transactionIdParamValidator,
  validate,
  getPaymentTransactionStatus
);

module.exports = router;
