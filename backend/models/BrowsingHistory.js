const mongoose = require('mongoose');

const browsingHistorySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['job_search', 'job_view'], required: true },
  query: { type: String, default: '' },
  jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job' },
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 90 }
});

module.exports = mongoose.model('BrowsingHistory', browsingHistorySchema);
