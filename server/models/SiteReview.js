const mongoose = require('mongoose');

const SiteReviewSchema = new mongoose.Schema(
  {
    hospitalId: { type: String, default: 'default', index: true },
    reference: { type: String, default: '' },
    name: { type: String, default: '' },
    email: { type: String, default: '' },
    petName: { type: String, default: '' },
    service: { type: String, default: '' },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    text: { type: String, default: '' },
    photos: [{ name: { type: String, default: '' } }],
    consentToPublish: { type: Boolean, default: false },
    status: { type: String, enum: ['Pending', 'Published', 'Rejected'], default: 'Pending' },
    moderatedBy: { type: String, default: '' },
    reply: { type: String, default: '' },
    submittedAt: { type: String, default: '' },
  },
  { timestamps: true },
);

SiteReviewSchema.index({ hospitalId: 1, reference: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('SiteReview', SiteReviewSchema);
