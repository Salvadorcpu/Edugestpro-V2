const express = require('express');
const router = express.Router();

const { createSlot, listSlots, deleteSlot } = require('../controllers/timetableController');
const { createSlotValidator, idParamValidator, listSlotsValidator } = require('../validators/timetableValidators');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

router.use(authenticate);

router.post('/', authorize(ROLES.ADMIN), createSlotValidator, validate, createSlot);
router.get('/', authorize(ROLES.ADMIN, ROLES.TEACHER, ROLES.PARENT), listSlotsValidator, validate, listSlots);
router.delete('/:id', authorize(ROLES.ADMIN), idParamValidator, validate, deleteSlot);

module.exports = router;
