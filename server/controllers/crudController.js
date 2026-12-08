// Client-generated string IDs are stored as _id so client and server stay in sync.
const asyncHandler = require('../middleware/asyncHandler');
const { ROOT_SUPER_ADMIN_EMAIL } = require('../services/superAdmin');

const SENSITIVE_FIELDS = ['password', 'resetToken', 'resetTokenExpiry'];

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
