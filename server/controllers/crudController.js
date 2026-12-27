// Client-generated string IDs are stored as _id so client and server stay in sync.
const bcrypt = require('bcryptjs');
const asyncHandler = require('../middleware/asyncHandler');
const { ROOT_SUPER_ADMIN_EMAIL } = require('../services/superAdmin');

const SENSITIVE_FIELDS = ['password', 'resetToken', 'resetTokenExpiry'];
const STAFF_ADMIN_ROLES = new Set(['Super Admin', 'Admin', 'Clinic Owner']);
const VALID_PAGE_MODULES = new Set([
  'dashboard',
  'patients',
  'appointments',
  'prescriptions',
  'vaccinations',
  'surgeries',
  'labTests',
  'radiology',
  'pharmacy',
  'grooming',
  'boarding',
  'billing',
  'staff',
  'settings',
  'analytics',
  'attendance',
  'leaves',
  'reports',
  'certificates',
  'branches',
]);

function sanitizeStaffPagePermissions(raw) {
  if (raw === null) return null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const cleaned = {};
  for (const key of Object.keys(raw)) {
    if (VALID_PAGE_MODULES.has(key) && typeof raw[key] === 'boolean') {
      cleaned[key] = raw[key];
    }
  }
  return cleaned;
}

function sanitizeStaffPermissionsField(Model, body, req, res) {
  if (Model.modelName !== 'Staff' || body.pagePermissions === undefined) {
    return true;
  }
  if (!req.user?.isRootSuperAdmin && !STAFF_ADMIN_ROLES.has(req.user?.role)) {
    res.status(403).json({
      error: 'FORBIDDEN',
      message: 'Only clinic administrators can manage staff page permissions.',
    });
    return false;
  }
  body.pagePermissions = sanitizeStaffPagePermissions(body.pagePermissions);
  return true;
}

function cleanDoc(d) {
  const obj = { ...d, id: d._id.toString() };
  for (const f of SENSITIVE_FIELDS) delete obj[f];
  return obj;
}

function resolveHospitalFilter(Model, req) {
  const hospitalId = req.user?.hospitalId || 'default';
  const filter = {};
  if (Model.schema.path('hospitalId')) {
    filter.hospitalId = hospitalId;
  }
  if (Model.modelName === 'Staff') {
    filter.email = { $ne: ROOT_SUPER_ADMIN_EMAIL };
  }
  return filter;
}

function createCrudController(Model) {
  return {
    list: asyncHandler(async (req, res) => {
      const filter = resolveHospitalFilter(Model, req);
      for (const key of Object.keys(req.query)) {
        if (key === 'hospitalId') continue;
        if (Model.schema.path(key)) {
          filter[key] = req.query[key];
        }
      }
      const docs = await Model.find(filter).lean();
      res.json(docs.map(cleanDoc));
    }),

    getById: asyncHandler(async (req, res) => {
      const filter = { _id: req.params.id, ...resolveHospitalFilter(Model, req) };
      const doc = await Model.findOne(filter).lean();
      if (!doc) return res.status(404).json({ error: 'NOT_FOUND', message: 'Resource not found' });
      res.json(cleanDoc(doc));
    }),

    create: asyncHandler(async (req, res) => {
      const body = { ...req.body };
      delete body.id;
      delete body._id;
      for (const f of SENSITIVE_FIELDS) delete body[f];
      if (Model.schema.path('hospitalId')) {
        body.hospitalId = req.user?.hospitalId || 'default';
      }

      if (!sanitizeStaffPermissionsField(Model, body, req, res)) return;

      if (Model.modelName === 'Owner') {
        const cleanEmail = String(req.body.email || '').trim().toLowerCase();
        body.email = cleanEmail;
        if (cleanEmail) {
          const exists = await Model.exists({ hospitalId: body.hospitalId, email: cleanEmail });
          if (exists) {
            return res.status(409).json({
              error: 'EMAIL_EXISTS',
              message: 'A client / patient account with this email already exists in this clinic.',
            });
          }
        }
        const rawPassword = typeof req.body.password === 'string' ? req.body.password.trim() : '';
        if (rawPassword) {
          if (rawPassword.length < 6) {
            return res.status(400).json({
              error: 'WEAK_PASSWORD',
              message: 'Portal password must be at least 6 characters.',
            });
          }
          body.password = await bcrypt.hash(rawPassword, 10);
          body.portalEnabled = true;
        }
      }

      const doc = await Model.create(body);
      const obj = doc.toObject();
      res.status(201).json(cleanDoc(obj));
    }),

    update: asyncHandler(async (req, res) => {
      const body = { ...req.body };
      delete body.id;
      delete body._id;
      delete body.hospitalId;
      for (const f of SENSITIVE_FIELDS) delete body[f];

      const filter = { _id: req.params.id, ...resolveHospitalFilter(Model, req) };
      if (!sanitizeStaffPermissionsField(Model, body, req, res)) return;
      if (Model.modelName === 'Owner' && body.email !== undefined) {
        const cleanEmail = String(body.email || '').trim().toLowerCase();
        body.email = cleanEmail;
        if (cleanEmail) {
          const exists = await Model.exists({
            hospitalId: filter.hospitalId,
            email: cleanEmail,
            _id: { $ne: req.params.id },
          });
          if (exists) {
            return res.status(409).json({
              error: 'EMAIL_EXISTS',
              message: 'Another client / patient account already uses this email in this clinic.',
            });
          }
        }
      }

      const doc = await Model.findOneAndUpdate(
        filter,
        { $set: body },
        { new: true, runValidators: true },
      ).lean();
      if (!doc) return res.status(404).json({ error: 'NOT_FOUND', message: 'Resource not found' });
      res.json(cleanDoc(doc));
    }),

    remove: asyncHandler(async (req, res) => {
      const filter = { _id: req.params.id, ...resolveHospitalFilter(Model, req) };
      const doc = await Model.findOneAndDelete(filter);
      if (!doc) return res.status(404).json({ error: 'NOT_FOUND', message: 'Resource not found' });
      res.json({ success: true, id: req.params.id });
    }),
  };
}

module.exports = createCrudController;
