const express = require('express');
const router = express.Router();

const { listAuditLogs } = require('../controllers/auditController');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

router.get('/', authenticate, authorize(ROLES.ADMIN), listAuditLogs);

module.exports = router;
