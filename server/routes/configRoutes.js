const express = require('express');
const jwt = require('jsonwebtoken');
const asyncHandler = require('../middleware/asyncHandler');
const { authRequired, staffOnly } = require('../middleware/authMiddleware');
const Config = require('../models/Config');
const Hospital = require('../models/Hospital');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET;

function tryDecodeUser(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ') || !JWT_SECRET) return null;
  try {
    return jwt.verify(header.slice(7), JWT_SECRET);
  } catch {
    return null;
  }
}

router.get(
  '/:key',
  asyncHandler(async (req, res) => {
    const decoded = tryDecodeUser(req);
    const isRootSuperAdmin =
      Boolean(decoded?.isRootSuperAdmin) || decoded?.hospitalId === '__platform__';
    let hospitalId = decoded?.hospitalId;

    // Never leak a client clinic's theme/settings onto the root Super Admin account.
    if (isRootSuperAdmin) {
      if (req.params.key === 'clinic-settings') {
        return res.status(404).json({ error: 'NOT_FOUND', message: 'Platform admin uses default theme' });
      }
      hospitalId = '__platform__';
    } else if (!hospitalId) {
      const def = await Hospital.findOne({ isDefault: true }).select('_id').lean();
      hospitalId = def ? def._id.toString() : 'default';
    }

    const doc = await Config.findOne({ hospitalId, key: req.params.key }).lean();
    if (doc) {
      return res.json({ key: doc.key, data: doc.data });
    }

    // Fallback synthesis from Hospital document if per-hospital Config not saved yet
    if (hospitalId && hospitalId !== 'default') {
      const hosp = await Hospital.findById(hospitalId).lean().catch(() => null);
      if (hosp) {
        if (req.params.key === 'feature-toggles') {
          return res.json({
            key: req.params.key,
            data: {
              whatsapp: hosp.features?.whatsapp !== false,
              certificates: hosp.features?.certificates !== false,
              reports: hosp.features?.reports !== false,
            },
          });
        }
        if (req.params.key === 'clinic-settings') {
          return res.json({
            key: req.params.key,
            data: {
              clinicName: hosp.name || 'Clinic',
              legalName: hosp.name || 'Clinic',
              phone: hosp.phone || '',
              email: hosp.email || '',
              address: hosp.address || '',
              clinicLogo: hosp.logoDataUrl || '',
              theme: hosp.theme || 'light',
              primaryColor: hosp.primaryColor || '#4C1D95',
              currency: 'INR',
              currencySymbol: '₹',
            },
          });
        }
      }
    }

    return res.status(404).json({ error: 'NOT_FOUND', message: 'Config not found' });
  }),
);

router.put(
  '/:key',
  authRequired,
  staffOnly,
  asyncHandler(async (req, res) => {
    const hospitalId = req.user?.hospitalId || 'default';
    if (req.params.key === 'feature-toggles' && !req.user?.isRootSuperAdmin) {
      return res.status(403).json({
        error: 'FORBIDDEN',
        message: 'Only platform Super Admin can alter module feature toggles',
      });
    }

    const doc = await Config.findOneAndUpdate(
      { hospitalId, key: req.params.key },
      { $set: { hospitalId, data: req.body } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).lean();

    // Keep the client hospital's saved theme in sync with its clinic-settings config.
    if (
      req.params.key === 'clinic-settings' &&
      !req.user?.isRootSuperAdmin &&
      hospitalId !== '__platform__' &&
      hospitalId !== 'default'
    ) {
      const allowedThemes = ['light', 'dark', 'plum', 'coral'];
      if (allowedThemes.includes(req.body?.theme)) {
        await Hospital.updateOne({ _id: hospitalId }, { $set: { theme: req.body.theme } }).catch(() => {});
      }
    }

    res.json({ key: doc.key, data: doc.data });
  }),
);

module.exports = router;
