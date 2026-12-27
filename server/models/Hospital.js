const mongoose = require('mongoose');
const { DEFAULT_BOOKING_SLOTS, normalizeSlug } = require('../utils/hospitalSlug');

const BranchSubSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    address: { type: String, default: '' },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },
  },
  { _id: false },
);

const DEFAULT_ALLOWED_PAGES = {
  dashboard: true,
  patients: true,
  appointments: true,
  prescriptions: true,
  vaccinations: true,
  surgeries: true,
  labTests: true,
  radiology: true,
  pharmacy: true,
  grooming: true,
  boarding: true,
  billing: true,
  reports: true,
  certificates: true,
  staff: true,
  attendance: true,
  leaves: true,
  branches: true,
  settings: true,
  analytics: true,
};

const HospitalSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, default: '', trim: true, lowercase: true, index: true },
    clinicType: { type: String, enum: ['veterinary', 'human'], default: 'veterinary' },
    address: { type: String, default: '' },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    attendanceRadiusMeters: { type: Number, default: 300, min: 10 },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    logoDataUrl: { type: String, default: '' },
    theme: { type: String, enum: ['light', 'dark', 'plum', 'coral'], default: 'light' },
    primaryColor: { type: String, default: '#4C1D95' },
    status: { type: String, enum: ['Active', 'Suspended'], default: 'Active' },
    isDefault: { type: Boolean, default: false },

    branchEnabled: { type: Boolean, default: true },
    branchLimit: { type: Number, default: 1, min: 1 },
    branches: { type: [BranchSubSchema], default: [] },

    features: {
      whatsapp: { type: Boolean, default: true },
      certificates: { type: Boolean, default: true },
      reports: { type: Boolean, default: true },
      patientSignup: { type: Boolean, default: true },
      visitFiles: { type: Boolean, default: true },
      xrayImaging: { type: Boolean, default: true },
    },

    allowedPages: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({ ...DEFAULT_ALLOWED_PAGES }),
    },

    whatsappConfig: {
      accessToken: { type: String, default: '' },
      phoneNumberId: { type: String, default: '' },
      businessAccountId: { type: String, default: '' },
      appSecret: { type: String, default: '' },
      verifyToken: { type: String, default: '' },
      defaultCountryCode: { type: String, default: '91' },
      reminderTemplateName: { type: String, default: 'appointment_reminder_24h' },
      vaccineTemplateName: { type: String, default: 'vaccine_due_reminder' },
      groomingTemplateName: { type: String, default: 'grooming_pickup_ready' },
      prescriptionTemplateName: { type: String, default: 'crelosia_prescription' },
      reportTemplateName: { type: String, default: 'pet_report' },
      certificateTemplateName: { type: String, default: 'pet_certificate' },
      templateLanguage: { type: String, default: 'en' },
    },

    adminName: { type: String, default: '' },
    doctorQualification: { type: String, default: '' },
    adminEmail: { type: String, default: '' },
    adminStaffId: { type: String, default: '' },

    accessStartDate: { type: String, default: '' },
    accessDurationYears: { type: Number, default: 1, min: 0 },
    accessEndDate: { type: String, default: '' },
    sellingPrice: { type: Number, default: 0, min: 0 },

    bookingConfig: {
      enabled: { type: Boolean, default: true },
      slotTimes: { type: [String], default: () => [...DEFAULT_BOOKING_SLOTS] },
    },
  },
  { timestamps: true },
);

HospitalSchema.pre('save', function () {
  if (!this.slug && this.name) {
    this.slug = normalizeSlug(this.name);
  }
});

HospitalSchema.statics.DEFAULT_ALLOWED_PAGES = DEFAULT_ALLOWED_PAGES;

module.exports = mongoose.model('Hospital', HospitalSchema);
