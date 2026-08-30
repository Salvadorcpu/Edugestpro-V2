const express = require('express');
const router = express.Router();

const {
  createStaff,
  listStaff,
  getStaff,
  updateStaff,
  deleteStaff,
  getParentChildren,
} = require('../controllers/userController');
const { createStaffValidator, updateStaffValidator, idParamValidator } = require('../validators/userValidators');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

router.use(authenticate, authorize(ROLES.ADMIN));

router.post('/', createStaffValidator, validate, createStaff);
router.get('/', listStaff);
router.get('/:id', idParamValidator, validate, getStaff);
router.get('/:id/children', idParamValidator, validate, getParentChildren);
router.put('/:id', updateStaffValidator, validate, updateStaff);
router.delete('/:id', idParamValidator, validate, deleteStaff);

module.exports = router;
