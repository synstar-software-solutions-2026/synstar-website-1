const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema({
  title: { type: String, required: true },
  location: { type: String, default: 'Chennai / Remote' },
  type: { type: String, default: 'Full-Time' },
  salary: { type: String, default: 'Competitive' },
  description: { type: String, required: true },
  company: { type: String, default: 'Syn Star' },
  logoDataUrl: { type: String, default: '' },
  jobType: { type: String, default: 'Full-Time' },
  workMode: { type: String, default: 'On-Site' },
  jobFunction: { type: String, default: 'General' },
  vacancies: { type: String, default: '1' },
  experience: { type: String, default: '0-1' },
  skills: { type: [String], default: [] },
  responsibilities: { type: [String], default: [] },
  requirements: { type: [String], default: [] },
  status: { type: String, default: 'Open' }
}, { timestamps: true });

module.exports = mongoose.model('Job', jobSchema);
