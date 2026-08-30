const express = require('express');
const router = express.Router();

const upload = require('../config/upload');
const {
  getBranding,
  getMyBranding,
  getMySchool,
  updateBranding,
  listSchools,
  createSchool,
  updateSchoolStatus,
  resetAdminPassword,
} = require('../controllers/schoolController');
const {
  slugParamValidator,
  updateBrandingValidator,
  createSchoolValidator,
  updateSchoolStatusValidator,
  resetAdminPasswordValidator,
} = require('../validators/schoolValidators');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

router.get('/branding/:slug', slugParamValidator, validate, getBranding);

router.get('/mine', authenticate, getMyBranding);

router.get('/', authenticate, authorize(ROLES.SUPER_ADMIN), listSchools);
router.post('/', authenticate, authorize(ROLES.SUPER_ADMIN), createSchoolValidator, validate, createSchool);
router.put(
  '/:id/status',
  authenticate,
  authorize(ROLES.SUPER_ADMIN),
  updateSchoolStatusValidator,
  validate,
  updateSchoolStatus
);
router.put(
  '/:id/admin-password',
  authenticate,
  authorize(ROLES.SUPER_ADMIN),
  resetAdminPasswordValidator,
  validate,
  resetAdminPassword
);

router.get('/me', authenticate, authorize(ROLES.ADMIN), getMySchool);
router.put(
  '/me',
  authenticate,
  authorize(ROLES.ADMIN),
  upload.fields([
    { name: 'logo', maxCount: 1 },
    { name: 'login_image', maxCount: 1 },
    { name: 'favicon', maxCount: 1 },
  ]),
  updateBrandingValidator,
  validate,
  updateBranding
);

module.exports = router;
