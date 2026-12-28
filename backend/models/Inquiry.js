const mongoose = require('mongoose');

const inquirySchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true },
  phone: { type: String, default: '' },
  service: { type: String, default: '' },
  subject: { type: String, default: '' },
  message: { type: String, required: true },
  rating: { type: Number, min: 1, max: 5, default: 5 },
  source: { type: String, enum: ['contact', 'feedback'], default: 'contact' },
  status: { type: String, enum: ['New', 'Resolved'], default: 'New' }
}, { timestamps: true });

module.exports = mongoose.model('Inquiry', inquirySchema);
