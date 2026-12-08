const express = require('express');
const asyncHandler = require('../middleware/asyncHandler');
const { authRequired, staffOnly } = require('../middleware/authMiddleware');
const { serializeHospitalForClient } = require('../controllers/authController');
const { normalizeSlug, sanitizeBookingConfig } = require('../utils/hospitalSlug');
const Hospital = require('../models/Hospital');
const Staff = require('../models/Staff');

const router = express.Router();
router.use(authRequired, staffOnly);

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    if (req.user.isRootSuperAdmin) {
      return res.json(null);
    }
    const hospital = await Hospital.findById(req.user.hospitalId).lean();
    if (!hospital) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Hospital not found' });
    }
    res.json(serializeHospitalForClient(hospital));
  }),
);

router.put(
  '/branches',
  asyncHandler(async (req, res) => {
    if (req.user.isRootSuperAdmin) {
      return res.status(400).json({ error: 'PLATFORM_ACCOUNT', message: 'Manage client branches from /superadmin.' });
    }

    const staff = await Staff.findById(req.user.sub).lean();
    if (!staff || !['Super Admin', 'Admin', 'Clinic Owner', 'Branch Manager'].includes(staff.role)) {
      return res.status(403).json({ error: 'FORBIDDEN', message: 'Insufficient permissions to manage branches.' });
    }

    const hospital = await Hospital.findById(req.user.hospitalId);
    if (!hospital) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Hospital not found' });
    }

    if (hospital.branchEnabled === false) {
      return res.status(403).json({ error: 'BRANCH_DISABLED', message: 'Multi-branch management is disabled for your plan.' });
    }

    const incoming = req.body?.branches;
    if (!Array.isArray(incoming) || incoming.length === 0) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'At least one branch is required.' });
    }

    const limit = Math.max(1, Number(hospital.branchLimit || 1));
    if (incoming.length > limit) {
      return res.status(400).json({
        error: 'BRANCH_LIMIT_EXCEEDED',
        message: `Your clinic plan allows up to ${limit} branch${limit === 1 ? '' : 'es'}. Contact platform administrator to increase your limit.`,
      });
    }

    hospital.branches = incoming
      .filter((b) => b && String(b.name || '').trim())
      .map((b, idx) => ({
        id: String(b.id || `branch-${idx + 1}`),
        name: String(b.name).trim(),
        phone: String(b.phone || '').trim(),
        email: String(b.email || '').trim(),
        address: String(b.address || '').trim(),
        status: b.status === 'Inactive' ? 'Inactive' : 'Active',
      }));

    if (hospital.branches.length === 0) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Each branch must have a valid name.' });
    }

    await hospital.save();
    res.json(serializeHospitalForClient(hospital));
  }),
);

router.put(
  '/booking-config',
  asyncHandler(async (req, res) => {
    if (req.user.isRootSuperAdmin) {
      return res.status(400).json({ error: 'PLATFORM_ACCOUNT', message: 'Booking slots are managed by each clinic admin.' });
    }

    const staff = await Staff.findById(req.user.sub).lean();
    if (!staff || !['Super Admin', 'Admin', 'Clinic Owner', 'Branch Manager'].includes(staff.role)) {
      return res.status(403).json({ error: 'FORBIDDEN', message: 'Insufficient permissions to configure online booking.' });
    }

    const hospital = await Hospital.findById(req.user.hospitalId);
    if (!hospital) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Hospital not found' });
    }

    if (hospital.features?.patientSignup === false) {
      return res.status(403).json({
        error: 'SIGNUP_DISABLED',
        message: 'Patient Online Signup & Portal is disabled for your clinic by the platform administrator.',
      });
    }

    if (req.body?.slug !== undefined) {
      const nextSlug = normalizeSlug(req.body.slug);
      if (!nextSlug) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Signup URL slug cannot be empty.' });
      }
      const conflict = await Hospital.exists({ slug: nextSlug, _id: { $ne: hospital._id } });
      if (conflict) {
        return res.status(409).json({ error: 'SLUG_TAKEN', message: 'This signup URL slug is already used by another clinic.' });
      }
      hospital.slug = nextSlug;
    }

    hospital.bookingConfig = sanitizeBookingConfig(req.body?.bookingConfig || req.body, hospital.bookingConfig);
    hospital.markModified('bookingConfig');
    await hospital.save();

    res.json(serializeHospitalForClient(hospital));
  }),
);

module.exports = router;
