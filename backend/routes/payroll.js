const express = require('express');
const router = express.Router();

const {
  listStaffWithProfiles,
  upsertSalaryProfile,
  suggestPayslip,
  createPayslip,
  listPayslips,
  getPayslip,
  updatePayslip,
  deletePayslip,
} = require('../controllers/payrollController');
const {
  staffIdParamValidator,
  salaryProfileValidator,
  createPayslipValidator,
  updatePayslipValidator,
  idParamValidator,
  listPayslipsValidator,
} = require('../validators/payrollValidators');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

router.use(authenticate);
router.use(authorize(ROLES.ADMIN));

router.get('/staff', listStaffWithProfiles);
router.put('/staff/:staff_id/salary-profile', salaryProfileValidator, validate, upsertSalaryProfile);
router.get('/staff/:staff_id/suggest', staffIdParamValidator, validate, suggestPayslip);

router.post('/payslips', createPayslipValidator, validate, createPayslip);
router.get('/payslips', listPayslipsValidator, validate, listPayslips);
router.get('/payslips/:id', idParamValidator, validate, getPayslip);
router.put('/payslips/:id', updatePayslipValidator, validate, updatePayslip);
router.delete('/payslips/:id', idParamValidator, validate, deletePayslip);

module.exports = router;
