const express = require('express');
const router = express.Router();
const { authRequired, requireRole } = require('../middleware/authMiddleware');
const { punch, applyLeave, decideLeave } = require('../controllers/attendanceController');

router.post('/punch', authRequired, punch);
router.post('/leave', authRequired, applyLeave);
router.put('/leave/:staffId/:leaveId', authRequired, requireRole('Super Admin', 'Admin', 'Clinic Owner', 'Branch Manager'), decideLeave);

module.exports = router;
