const express = require('express');
const router = express.Router();

const { getCandidates, applyPromotions, getStudentHistory } = require('../controllers/promotionController');
const {
  candidatesValidator,
  applyPromotionsValidator,
  studentIdParamValidator,
} = require('../validators/promotionValidators');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

router.use(authenticate);
router.use(authorize(ROLES.ADMIN));

router.get('/candidates', candidatesValidator, validate, getCandidates);
router.post('/apply', applyPromotionsValidator, validate, applyPromotions);
router.get('/students/:studentId', studentIdParamValidator, validate, getStudentHistory);

module.exports = router;
