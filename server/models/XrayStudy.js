const mongoose = require('mongoose');

const XrayImageSchema = new mongoose.Schema(
  {
    id: { type: String, default: '' },
    name: { type: String, default: '' },
    url: { type: String, default: '' },
    description: { type: String, default: '' },
    date: { type: String, default: '' },
    projection: { type: String, default: '' },
    windowPreset: { type: String, default: 'default' },
    isDicom: { type: Boolean, default: false },
    dicomMeta: { type: mongoose.Schema.Types.Mixed, default: null },
    annotationsCount: { type: Number, default: 0 },
  },
  { _id: false },
);

const XrayStudySchema = new mongoose.Schema(
  {
    hospitalId: { type: String, default: 'default', index: true },
    studyNumber: { type: String, default: '', index: true },
    petId: { type: String, required: true, index: true },
    ownerId: { type: String, default: '', index: true },
    appointmentId: { type: String, default: '' },
    medRecordId: { type: String, default: '' },
    invoiceId: { type: String, default: '' },
    branch: { type: String, default: '' },

    studyType: {
      type: String,
      enum: [
        'Digital X-Ray (DR)',
        'CR X-Ray',
        'Portable X-Ray',
        'Dental X-Ray',
        'Fluoroscopy',
        'Contrast Study',
      ],
      default: 'Digital X-Ray (DR)',
    },
    bodyRegion: { type: String, default: '' },
    projection: { type: String, default: 'AP / VD' },
    kvp: { type: String, default: '' },
    mas: { type: String, default: '' },
    contrastUsed: { type: Boolean, default: false },
    contrastAgent: { type: String, default: '' },

    priority: {
      type: String,
      enum: ['Routine', 'Urgent', 'STAT'],
      default: 'Routine',
    },
    status: {
      type: String,
      enum: ['Ordered', 'X-Ray Taken', 'Radiologist Review', 'Reported', 'Cancelled'],
      default: 'Ordered',
    },

    orderedBy: { type: String, default: '' },
    technician: { type: String, default: '' },
    radiologist: { type: String, default: '' },
    radiologistQualification: { type: String, default: '' },
    studyDate: { type: String, default: '' },
    reportedDate: { type: String, default: '' },

    clinicalHistory: { type: String, default: '' },
    findings: { type: String, default: '' },
    impression: { type: String, default: '' },
    recommendations: { type: String, default: '' },
    aiDraft: { type: String, default: '' },

    images: { type: [XrayImageSchema], default: [] },
    pdfData: { type: String, default: '' },

    cost: { type: Number, default: 0 },
    whatsappSentAt: { type: String, default: '' },
    createdAt: { type: String, default: '' },
  },
  { timestamps: true },
);

module.exports = mongoose.model('XrayStudy', XrayStudySchema);
