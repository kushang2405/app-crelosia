const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema(
  {
    hospitalId: { type: String, default: 'default', index: true },
    reference: { type: String, default: '' },
    source: { type: String, enum: ['Contact form', 'FAQ question', 'Booking request', 'Other'], default: 'Contact form' },
    name: { type: String, default: '' },
    email: { type: String, default: '' },
    phone: { type: String, default: '' },
    petName: { type: String, default: '' },
    topic: { type: String, default: '' },
    branch: { type: String, default: '' },
    message: { type: String, default: '' },
    attachments: [{ name: { type: String, default: '' }, size: { type: Number, default: 0 } }],
    consent: { type: Boolean, default: false },
    status: { type: String, enum: ['New', 'In progress', 'Answered', 'Closed'], default: 'New' },
    assignedTo: { type: String, default: '' },
    response: { type: String, default: '' },
    receivedAt: { type: String, default: '' },
    respondedAt: { type: String, default: '' },
  },
  { timestamps: true },
);

MessageSchema.index({ hospitalId: 1, reference: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('Message', MessageSchema);
