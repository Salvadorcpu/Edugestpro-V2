const express = require('express');
const router = express.Router();

const {
  createSession,
  listSessions,
  getSession,
  upsertRecords,
  getSessionRecords,
  getStudentHistory,
  getAlerts,
} = require('../controllers/attendanceController');
const {
  createSessionValidator,
  idParamValidator,
  upsertRecordsValidator,
  listSessionsValidator,
  studentHistoryValidator,
} = require('../validators/attendanceValidators');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

router.use(authenticate);

router.post('/sessions', authorize(ROLES.ADMIN, ROLES.TEACHER), createSessionValidator, validate, createSession);
router.get('/sessions', authorize(ROLES.ADMIN, ROLES.TEACHER), listSessionsValidator, validate, listSessions);
router.get('/sessions/:id', authorize(ROLES.ADMIN, ROLES.TEACHER), idParamValidator, validate, getSession);
router.put(
  '/sessions/:id/records',
  authorize(ROLES.ADMIN, ROLES.TEACHER),
  upsertRecordsValidator,
  validate,
  upsertRecords
);
router.get(
  '/sessions/:id/records',
  authorize(ROLES.ADMIN, ROLES.TEACHER),
  idParamValidator,
  validate,
  getSessionRecords
);

router.get('/alerts', authorize(ROLES.ADMIN, ROLES.TEACHER), getAlerts);

router.get(
  '/students/:studentId',
  authorize(ROLES.ADMIN, ROLES.TEACHER, ROLES.PARENT),
  studentHistoryValidator,
  validate,
  getStudentHistory
);

module.exports = router;
