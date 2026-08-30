const express = require('express');
const router = express.Router();

const { listAdmins, createAdmin, updateAdminStatus } = require('../controllers/platformAdminController');
const { createAdminValidator, updateAdminStatusValidator } = require('../validators/platformAdminValidators');
const validate = require('../middleware/validate');
const { authenticate, authorize, requireOwner } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

router.use(authenticate, authorize(ROLES.SUPER_ADMIN));

router.get('/', listAdmins);
router.post('/', requireOwner, createAdminValidator, validate, createAdmin);
router.put('/:id/status', requireOwner, updateAdminStatusValidator, validate, updateAdminStatus);

module.exports = router;
