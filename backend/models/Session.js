const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  device: { type: String, default: 'Unknown Device' },
  ip: { type: String, default: '' },
  revoked: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  lastActiveAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Session', sessionSchema);
