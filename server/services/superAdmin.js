const bcrypt = require('bcryptjs');
const Hospital = require('../models/Hospital');
const Staff = require('../models/Staff');
const Config = require('../models/Config');
const Owner = require('../models/Owner');
const Pet = require('../models/Pet');
const Appointment = require('../models/Appointment');
const MedRecord = require('../models/MedRecord');
const Vaccination = require('../models/Vaccination');
const Prescription = require('../models/Prescription');
const Surgery = require('../models/Surgery');
const LabTest = require('../models/LabTest');
const MedStock = require('../models/MedStock');
const Invoice = require('../models/Invoice');
const Expense = require('../models/Expense');
const Grooming = require('../models/Grooming');
const Boarding = require('../models/Boarding');
const PharmacySale = require('../models/PharmacySale');
const Supplier = require('../models/Supplier');
const Purchase = require('../models/Purchase');
const Warehouse = require('../models/Warehouse');
const InventoryItem = require('../models/InventoryItem');
const StockTransfer = require('../models/StockTransfer');
const StockAdjustment = require('../models/StockAdjustment');
const Campaign = require('../models/Campaign');
const Segment = require('../models/Segment');
const Message = require('../models/Message');
const SiteReview = require('../models/SiteReview');
const Subscriber = require('../models/Subscriber');
const DiagnosticReport = require('../models/DiagnosticReport');
const Certificate = require('../models/Certificate');
const WhatsappLog = require('../models/WhatsappLog');

const ROOT_SUPER_ADMIN_EMAIL = (process.env.SUPERADMIN_EMAIL || 'superadmin@gmail.com').trim().toLowerCase();
const ROOT_SUPER_ADMIN_PASSWORD = process.env.SUPERADMIN_PASSWORD || 'Superadmin@24102005';
const PLATFORM_HOSPITAL_ID = '__platform__';

const TENANT_MODELS = [
  Config,
  Owner,
  Pet,
  Appointment,
  MedRecord,
  Vaccination,
  Prescription,
  Surgery,
  LabTest,
  MedStock,
  Invoice,
  Expense,
  Grooming,
  Boarding,
  PharmacySale,
  Supplier,
  Purchase,
  Warehouse,
  InventoryItem,
  StockTransfer,
  StockAdjustment,
  Campaign,
  Segment,
  Message,
  SiteReview,
  Subscriber,
  DiagnosticReport,
  Certificate,
  WhatsappLog,
];

const LEGACY_INDEXES_TO_DROP = [
  { Model: Certificate, indexName: 'certificateNo_1' },
  { Model: Config, indexName: 'key_1' },
  { Model: Expense, indexName: 'number_1' },
  { Model: Invoice, indexName: 'number_1' },
  { Model: Message, indexName: 'reference_1' },
  { Model: SiteReview, indexName: 'reference_1' },
  { Model: Subscriber, indexName: 'email_1' },
];

async function dropLegacyUniqueIndexes() {
  for (const { Model, indexName } of LEGACY_INDEXES_TO_DROP) {
    try {
      const indexes = await Model.collection.indexes();
      if (indexes.some((idx) => idx.name === indexName)) {
        await Model.collection.dropIndex(indexName);
        console.log(`[superAdmin] Dropped legacy index ${Model.modelName}.${indexName}`);
      }
    } catch {
      // Collection may not exist yet; ignore cleanly
    }
    try {
      await Model.syncIndexes();
    } catch (err) {
      console.warn(`[superAdmin] syncIndexes warning for ${Model.modelName}:`, err?.message || err);
    }
  }
}

/**
 * Runs on every DB connection: ensures ONLY the root Super Admin account exists.
 * Does NOT seed any default hospital, client staff, or sample clinic records.
 */
async function ensureSuperAdmin() {
  let created = false;

  await dropLegacyUniqueIndexes();

  const rootExists = await Staff.findOne({ email: ROOT_SUPER_ADMIN_EMAIL });
  if (!rootExists) {
    await Staff.create({
      hospitalId: PLATFORM_HOSPITAL_ID,
      name: 'Super Admin',
      email: ROOT_SUPER_ADMIN_EMAIL,
      password: await bcrypt.hash(ROOT_SUPER_ADMIN_PASSWORD, 10),
      role: 'Super Admin',
      status: 'Active',
      branch: 'Platform',
      branchAccess: [],
      hireDate: new Date().toISOString().slice(0, 10),
      department: 'Executive Administration',
      employmentType: 'Full-time',
    });
    console.log(`[superAdmin] Created root Super Admin account (${ROOT_SUPER_ADMIN_EMAIL})`);
    created = true;
  } else if (rootExists.hospitalId !== PLATFORM_HOSPITAL_ID || rootExists.role !== 'Super Admin') {
    rootExists.hospitalId = PLATFORM_HOSPITAL_ID;
    rootExists.role = 'Super Admin';
    await rootExists.save();
  }

  return created;
}

module.exports = {
  ROOT_SUPER_ADMIN_EMAIL,
  PLATFORM_HOSPITAL_ID,
  TENANT_MODELS,
  ensureSuperAdmin,
  dropLegacyUniqueIndexes,
};
