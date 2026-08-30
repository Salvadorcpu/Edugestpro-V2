const express = require('express');
const router = express.Router();

const {
  createClass,
  listClasses,
  getClass,
  updateClass,
  deleteClass,
  assignTeacher,
  unassignTeacher,
  updateTeacherAssignment,
  getClassTeachers,
} = require('../controllers/classController');
const {
  createClassValidator,
  updateClassValidator,
  idParamValidator,
  assignTeacherValidator,
  unassignTeacherValidator,
  updateTeacherAssignmentValidator,
} = require('../validators/classValidators');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

router.use(authenticate);

router.get('/', authorize(ROLES.ADMIN, ROLES.TEACHER), listClasses);
router.get('/:id', authorize(ROLES.ADMIN, ROLES.TEACHER), idParamValidator, validate, getClass);

router.post('/', authorize(ROLES.ADMIN), createClassValidator, validate, createClass);
router.put('/:id', authorize(ROLES.ADMIN), updateClassValidator, validate, updateClass);
router.delete('/:id', authorize(ROLES.ADMIN), idParamValidator, validate, deleteClass);

router.get(
  '/:id/teachers',
  authorize(ROLES.ADMIN, ROLES.TEACHER),
  idParamValidator,
  validate,
  getClassTeachers
);
router.post('/:id/teachers', authorize(ROLES.ADMIN), assignTeacherValidator, validate, assignTeacher);
router.put(
  '/:id/teachers/:teacherId',
  authorize(ROLES.ADMIN),
  updateTeacherAssignmentValidator,
  validate,
  updateTeacherAssignment
);
router.delete(
  '/:id/teachers/:teacherId',
  authorize(ROLES.ADMIN),
  unassignTeacherValidator,
  validate,
  unassignTeacher
);

module.exports = router;
