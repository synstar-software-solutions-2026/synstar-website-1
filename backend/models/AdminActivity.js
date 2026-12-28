const mongoose = require('mongoose');

const adminActivitySchema = new mongoose.Schema({
  adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  nameSnapshot: { type: String, default: '' },
  emailAttempted: { type: String, lowercase: true, trim: true, index: true },
  result: { type: String, enum: ['success', 'failed'], required: true, index: true },
  failReason: { type: String, default: '' },
  loginAt: { type: Date, default: Date.now, index: true },
  logoutAt: { type: Date, default: null },
  logoutType: { type: String, default: '' },
  lastSeenAt: { type: Date, default: Date.now },
  durationSeconds: { type: Number, default: 0 },
  ip: { type: String, default: '' },
  userAgent: { type: String, default: '' },
  deviceName: { type: String, default: '' },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', default: null },
  twoFactorUsed: { type: Boolean, default: false },
  trustedDeviceUsed: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('AdminActivity', adminActivitySchema);
