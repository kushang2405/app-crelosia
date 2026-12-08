const mongoose = require('mongoose');

const SubscriberSchema = new mongoose.Schema(
  {
    hospitalId: { type: String, default: 'default', index: true },
    email: { type: String, default: '' },
    source: { type: String, default: 'Blog newsletter' },
    consent: { type: Boolean, default: false },
    status: { type: String, enum: ['Subscribed', 'Unsubscribed'], default: 'Subscribed' },
    subscribedAt: { type: String, default: '' },
    unsubscribedAt: { type: String, default: '' },
  },
  { timestamps: true },
);

SubscriberSchema.index({ hospitalId: 1, email: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('Subscriber', SubscriberSchema);
