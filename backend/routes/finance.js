const express = require('express');
const router = express.Router();

const {
  createFeeSchedule,
  listFeeSchedules,
  listInvoices,
  getInvoice,
  createPayment,
  getSummary,
  getStudentInvoices,
} = require('../controllers/financeController');
const {
  createFeeScheduleValidator,
  listFeeSchedulesValidator,
  idParamValidator,
  listInvoicesValidator,
  createPaymentValidator,
  studentInvoicesValidator,
} = require('../validators/financeValidators');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

router.use(authenticate);

router.post('/fee-schedules', authorize(ROLES.ADMIN), createFeeScheduleValidator, validate, createFeeSchedule);
router.get('/fee-schedules', authorize(ROLES.ADMIN), listFeeSchedulesValidator, validate, listFeeSchedules);

router.get('/invoices', authorize(ROLES.ADMIN), listInvoicesValidator, validate, listInvoices);
router.get('/invoices/:id', authorize(ROLES.ADMIN), idParamValidator, validate, getInvoice);
router.post('/invoices/:id/payments', authorize(ROLES.ADMIN), createPaymentValidator, validate, createPayment);

router.get('/summary', authorize(ROLES.ADMIN), getSummary);

router.get(
  '/students/:studentId',
  authorize(ROLES.ADMIN, ROLES.PARENT),
  studentInvoicesValidator,
  validate,
  getStudentInvoices
);

module.exports = router;
