const mongoose = require('mongoose');

const profileSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  personal: {
    firstName: { type: String, default: '', trim: true },
    lastName: { type: String, default: '', trim: true },
    email: { type: String, default: '', lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    gender: { type: String, enum: ['', 'Male', 'Female', 'Transgender'], default: '' },
    address: { type: String, default: '', trim: true },
    city: { type: String, default: '', trim: true },
    pinCode: { type: String, default: '', trim: true },
    profilePicture: { type: String, default: '' },
    headline: { type: String, default: '', trim: true },
    github: { type: String, default: '', trim: true },
    linkedin: { type: String, default: '', trim: true },
    portfolio: { type: String, default: '', trim: true },
    objective: { type: String, default: '', trim: true }
  },
  projects: [{
    title: { type: String, default: '' },
    techStack: { type: String, default: '' },
    description: { type: String, default: '' }
  }],
  certifications: { type: [String], default: [] },
  education: [{
    degree: { type: String, default: '' },
    institution: { type: String, default: '' },
    specialisation: { type: String, default: '' },
    grade: { type: String, default: '' },
    location: { type: String, default: '' },
    yearOfCompletion: { type: String, default: '' }
  }],
  experience: [{
    jobTitle: { type: String, default: '' },
    company: { type: String, default: '' },
    employmentType: { type: String, default: '' },
    location: { type: String, default: '' },
    isCurrent: { type: Boolean, default: false },
    startMonth: { type: String, default: '' },
    startYear: { type: String, default: '' },
    endMonth: { type: String, default: '' },
    endYear: { type: String, default: '' }
  }],
  skills: {
    type: [String],
    validate: [arr => arr.length <= 5, 'Maximum 5 skills allowed']
  },
  isFresher: { type: Boolean, default: false },
  visibleToRecruiters: { type: Boolean, default: true },
  resume: {
    fileName: { type: String, default: '' },
    storedName: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    size: { type: Number, default: 0 },
    dataUrl: { type: String, default: '' },
    uploadedAt: { type: Date }
  },
  completionPercentage: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Profile', profileSchema);
