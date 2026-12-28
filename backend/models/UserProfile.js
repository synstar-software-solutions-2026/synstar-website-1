const mongoose = require('mongoose');

const userProfileSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  avatarDataUrl: { type: String, default: '' },
  firstName: { type: String, default: '' },
  lastName: { type: String, default: '' },
  phone: { type: String, default: '' },
  gender: { type: String, enum: ['', 'Male', 'Female', 'Transgender'], default: '' },
  address: { type: String, default: '' },
  city: { type: String, default: '' },
  pinCode: { type: String, default: '' },
  resumeName: { type: String, default: '' },
  resumeDataUrl: { type: String, default: '' },
  educations: [{
    degree: String,
    institution: String,
    subject: String,
    grade: String,
    location: String,
    year: String
  }],
  experiences: [{
    jobRole: String,
    company: String,
    companyLocation: String,
    companyType: String,
    currentlyWorking: Boolean,
    startMonth: String,
    startYear: String,
    endMonth: String,
    endYear: String
  }],
  skills: [String],
  completionPercent: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('UserProfile', userProfileSchema);
