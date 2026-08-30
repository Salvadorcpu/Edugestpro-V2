const express = require('express');
const router = express.Router();

const {
  createStudent,
  listStudents,
  getStudent,
  updateStudent,
  deleteStudent,
  linkParent,
  unlinkParent,
  getStudentParents,
  uploadStudentDocument,
  listStudentDocuments,
  deleteStudentDocument,
} = require('../controllers/studentController');
const {
  createStudentValidator,
  updateStudentValidator,
  idParamValidator,
  linkParentValidator,
  unlinkParentValidator,
  docParamValidator,
} = require('../validators/studentValidators');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');
const uploadDocuments = require('../config/uploadDocuments');

router.use(authenticate);

router.get('/', authorize(ROLES.ADMIN, ROLES.TEACHER, ROLES.PARENT), listStudents);
router.get('/:id', authorize(ROLES.ADMIN, ROLES.TEACHER, ROLES.PARENT), idParamValidator, validate, getStudent);

router.post('/', authorize(ROLES.ADMIN), createStudentValidator, validate, createStudent);
router.put('/:id', authorize(ROLES.ADMIN), updateStudentValidator, validate, updateStudent);
router.delete('/:id', authorize(ROLES.ADMIN), idParamValidator, validate, deleteStudent);

router.get(
  '/:id/parents',
  authorize(ROLES.ADMIN, ROLES.TEACHER),
  idParamValidator,
  validate,
  getStudentParents
);
router.post('/:id/parents', authorize(ROLES.ADMIN), linkParentValidator, validate, linkParent);
router.delete('/:id/parents/:parentId', authorize(ROLES.ADMIN), unlinkParentValidator, validate, unlinkParent);

router.get('/:id/documents', authorize(ROLES.ADMIN), idParamValidator, validate, listStudentDocuments);
router.post(
  '/:id/documents',
  authorize(ROLES.ADMIN),
  uploadDocuments.single('document'),
  idParamValidator,
  validate,
  uploadStudentDocument
);
router.delete(
  '/:id/documents/:docId',
  authorize(ROLES.ADMIN),
  docParamValidator,
  validate,
  deleteStudentDocument
);

module.exports = router;
