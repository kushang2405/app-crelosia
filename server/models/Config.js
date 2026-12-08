const mongoose = require('mongoose');

const ConfigSchema = new mongoose.Schema(
  {
    hospitalId: { type: String, default: 'default', index: true },
    key: { type: String, required: true, index: true },
    data: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true },
);

ConfigSchema.index({ hospitalId: 1, key: 1 }, { unique: true });

module.exports = mongoose.model('Config', ConfigSchema);
