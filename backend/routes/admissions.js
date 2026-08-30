const express = require('express');
const router = express.Router();

const {
  createApplicant,
  listApplicants,
  getApplicant,
  updateApplicant,
  decideApplicant,
  convertApplicant,
  getApplicantResults,
  createTest,
  listTests,
  getTest,
  upsertResults,
  getTestResults,
  getPublicClasses,
  publicApply,
} = require('../controllers/admissionController');
const {
  createApplicantValidator,
  updateApplicantValidator,
  idParamValidator,
  decisionValidator,
  listApplicantsValidator,
  createTestValidator,
  listTestsValidator,
  upsertResultsValidator,
  publicSlugValidator,
  publicApplyValidator,
} = require('../validators/admissionValidators');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');
const uploadDocuments = require('../config/uploadDocuments');

router.get('/public/:slug/classes', publicSlugValidator, validate, getPublicClasses);
router.post(
  '/public/:slug/apply',
  uploadDocuments.fields([
    { name: 'birth_certificate', maxCount: 1 },
    { name: 'previous_report_card', maxCount: 1 },
    { name: 'id_photo', maxCount: 1 },
  ]),
  publicApplyValidator,
  validate,
  publicApply
);

router.use(authenticate, authorize(ROLES.ADMIN));

router.post('/applicants', createApplicantValidator, validate, createApplicant);
router.get('/applicants', listApplicantsValidator, validate, listApplicants);
router.get('/applicants/:id', idParamValidator, validate, getApplicant);
router.put('/applicants/:id', updateApplicantValidator, validate, updateApplicant);
router.put('/applicants/:id/decision', decisionValidator, validate, decideApplicant);
router.post('/applicants/:id/convert', idParamValidator, validate, convertApplicant);
router.get('/applicants/:id/results', idParamValidator, validate, getApplicantResults);

router.post('/tests', createTestValidator, validate, createTest);
router.get('/tests', listTestsValidator, validate, listTests);
router.get('/tests/:id', idParamValidator, validate, getTest);
router.put('/tests/:id/results', upsertResultsValidator, validate, upsertResults);
router.get('/tests/:id/results', idParamValidator, validate, getTestResults);

module.exports = router;
