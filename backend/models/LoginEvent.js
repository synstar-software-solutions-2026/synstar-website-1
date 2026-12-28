const mongoose = require('mongoose');

const loginEventSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  email: { type: String, default: '' },
  success: { type: Boolean, required: true },
  ip: { type: String, default: '' },
  device: { type: String, default: 'Unknown Device' },
  reason: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 90 } // Auto-delete after 90 days
});

module.exports = mongoose.model('LoginEvent', loginEventSchema);
