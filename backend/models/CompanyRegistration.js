const mongoose = require('mongoose');

const companyRegistrationSchema = new mongoose.Schema({
  fullName: { type: String, required: true },
  email: { type: String, required: true },
  phone: { type: String, required: true },
  companyName: { type: String, default: '' },
  website: { type: String, default: '' },
  location: { type: String, default: '' },
  address: { type: String, default: '' },
  positionRole: { type: String, default: '' },
  position: { type: String, default: '' },
  salaryRange: { type: String, default: '' },
  experience: { type: String, default: '' },
  description: { type: String, default: '' },
  jobDescription: { type: String, default: '' },
  jdFileName: { type: String, default: '' },
  jdDataUrl: { type: String, default: '' },
  logoFileName: { type: String, default: '' },
  logoDataUrl: { type: String, default: '' },
  status: { type: String, default: 'New' }
}, { timestamps: true });

module.exports = mongoose.model('CompanyRegistration', companyRegistrationSchema);
