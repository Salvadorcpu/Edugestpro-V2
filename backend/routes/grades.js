const express = require('express');
const router = express.Router();

const {
  createEvaluation,
  listEvaluations,
  getEvaluation,
  updateEvaluation,
  deleteEvaluation,
  upsertGrades,
  getEvaluationGrades,
  getStudentGrades,
  getStudentAverages,
  getStudentBulletin,
} = require('../controllers/gradeController');
const {
  createEvaluationValidator,
  updateEvaluationValidator,
  idParamValidator,
  upsertGradesValidator,
  listEvaluationsValidator,
  studentGradesValidator,
  bulletinValidator,
} = require('../validators/gradeValidators');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

router.use(authenticate);

router.post(
  '/evaluations',
  authorize(ROLES.ADMIN, ROLES.TEACHER),
  createEvaluationValidator,
  validate,
  createEvaluation
);
router.get(
  '/evaluations',
  authorize(ROLES.ADMIN, ROLES.TEACHER),
  listEvaluationsValidator,
  validate,
  listEvaluations
);
router.get(
  '/evaluations/:id',
  authorize(ROLES.ADMIN, ROLES.TEACHER),
  idParamValidator,
  validate,
  getEvaluation
);
router.put(
  '/evaluations/:id',
  authorize(ROLES.ADMIN, ROLES.TEACHER),
  updateEvaluationValidator,
  validate,
  updateEvaluation
);
router.delete(
  '/evaluations/:id',
  authorize(ROLES.ADMIN, ROLES.TEACHER),
  idParamValidator,
  validate,
  deleteEvaluation
);

router.put(
  '/evaluations/:id/grades',
  authorize(ROLES.ADMIN, ROLES.TEACHER),
  upsertGradesValidator,
  validate,
  upsertGrades
);
router.get(
  '/evaluations/:id/grades',
  authorize(ROLES.ADMIN, ROLES.TEACHER),
  idParamValidator,
  validate,
  getEvaluationGrades
);

router.get(
  '/students/:studentId',
  authorize(ROLES.ADMIN, ROLES.TEACHER, ROLES.PARENT),
  studentGradesValidator,
  validate,
  getStudentGrades
);
router.get(
  '/students/:studentId/average',
  authorize(ROLES.ADMIN, ROLES.TEACHER, ROLES.PARENT),
  studentGradesValidator,
  validate,
  getStudentAverages
);
router.get(
  '/students/:studentId/bulletin',
  authorize(ROLES.ADMIN, ROLES.TEACHER, ROLES.PARENT),
  bulletinValidator,
  validate,
  getStudentBulletin
);

module.exports = router;
