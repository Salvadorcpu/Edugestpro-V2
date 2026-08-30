const express = require('express');
const router = express.Router();

const { createAnnouncement, listAnnouncements, deleteAnnouncement } = require('../controllers/announcementController');
const { createAnnouncementValidator, idParamValidator } = require('../validators/announcementValidators');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

router.use(authenticate);

router.post('/', authorize(ROLES.ADMIN), createAnnouncementValidator, validate, createAnnouncement);
router.get('/', authorize(ROLES.ADMIN, ROLES.TEACHER, ROLES.PARENT), listAnnouncements);
router.delete('/:id', authorize(ROLES.ADMIN), idParamValidator, validate, deleteAnnouncement);

module.exports = router;
