require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const TrustedDevice = require('../models/TrustedDevice');

async function run() {
  const email = (process.argv[2] || '').trim().toLowerCase();
  if (!email) {
    console.error('Usage: node scripts/reset-2fa.js <email>');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URI);
  const user = await User.findOneAndUpdate(
    { email },
    { twoFactorEnabled: false, twoFactorSecret: '', backupCodes: [], failedLoginAttempts: 0, lockUntil: null },
    { new: true }
  );
  if (!user) {
    console.error('User not found:', email);
    process.exit(1);
  }
  await TrustedDevice.updateMany({ userId: user._id }, { revoked: true });
  console.log('2FA reset successfully for:', email);
  await mongoose.disconnect();
}

run().catch(err => {
  console.error('Reset failed:', err.message);
  process.exit(1);
});
