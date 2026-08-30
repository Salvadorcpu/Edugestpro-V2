const express = require('express');
const router = express.Router();

router.use('/auth', require('./auth'));
router.use('/users', require('./users'));
router.use('/classes', require('./classes'));
router.use('/students', require('./students'));
router.use('/attendance', require('./attendance'));
router.use('/grades', require('./grades'));
router.use('/admissions', require('./admissions'));
router.use('/finance', require('./finance'));
router.use('/payments', require('./payments'));
router.use('/announcements', require('./announcements'));
router.use('/timetable', require('./timetable'));
router.use('/audit', require('./audit'));
router.use('/inventory', require('./inventory'));
router.use('/payroll', require('./payroll'));
router.use('/promotions', require('./promotions'));
router.use('/schools', require('./schools'));
router.use('/platform-admins', require('./platformAdmins'));

module.exports = router;
