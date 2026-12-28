require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const User = require('../models/User');
const Profile = require('../models/Profile');
const Application = require('../models/Application');
const Job = require('../models/Job');

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const outDir = path.join(__dirname, '..', 'backups', stamp);
  fs.mkdirSync(outDir, { recursive: true });

  const users = await User.find().select('-password -twoFactorSecret -backupCodes').lean();
  const profiles = await Profile.find().lean();
  const applications = await Application.find().lean();
  const jobs = await Job.find().lean();

  fs.writeFileSync(path.join(outDir, 'users.json'), JSON.stringify(users, null, 2));
  fs.writeFileSync(path.join(outDir, 'profiles.json'), JSON.stringify(profiles, null, 2));
  fs.writeFileSync(path.join(outDir, 'applications.json'), JSON.stringify(applications, null, 2));
  fs.writeFileSync(path.join(outDir, 'jobs.json'), JSON.stringify(jobs, null, 2));

  console.log('Backup saved to:', outDir);
  await mongoose.disconnect();
}

run().catch(err => {
  console.error('Backup failed:', err.message);
  process.exit(1);
});
