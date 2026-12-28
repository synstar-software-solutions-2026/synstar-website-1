require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');

const User = require('./models/User');
const CompanyRegistration = require('./models/CompanyRegistration');
const Inquiry = require('./models/Inquiry');
const Job = require('./models/Job');
const UserProfile = require('./models/UserProfile');
const Profile = require('./models/Profile');
const Application = require('./models/Application');
const EmailConfig = require('./models/EmailConfig');
const { sendNotificationToConfiguredEmails } = require('./services/emailNotifier');
const crypto = require('crypto');

const app = express();
app.use(cors());
app.use(express.json({ limit: '6mb' }));
// 301 SEO Redirects for legacy URLs
const seoRedirects = {
  '/about': '/about.html',
  '/job': '/jobs.html',
  '/contact-us': '/contact.html',
  '/recruitment-agency': '/recruitment-excellence.html',
  '/hr': '/hr-consultancy.html',
  '/staffing-services': '/startup-development.html',
  '/global-recruitment': '/global-recruitment.html',
  '/3pl-warehouse-operations': '/3pl-warehouse.html',
  '/software-solutions': '/software-development.html',
  '/service': '/services.html',
  '/company': '/company-registration.html'
};
Object.entries(seoRedirects).forEach(([from, to]) => {
  app.get(from, (req, res) => res.redirect(301, to));
});

// Dynamic Sitemap.xml (registered BEFORE express.static so it always wins)
app.get('/sitemap.xml', async (req, res) => {
  try {
    const staticUrls = [
      { loc: 'https://synstarstaffing.com/', p: '1.0' },
      { loc: 'https://synstarstaffing.com/about.html', p: '0.9' },
      { loc: 'https://synstarstaffing.com/services.html', p: '0.9' },
      { loc: 'https://synstarstaffing.com/jobs.html', p: '0.9' },
      { loc: 'https://synstarstaffing.com/blog', p: '0.9' },
      { loc: 'https://synstarstaffing.com/company-registration.html', p: '0.8' },
      { loc: 'https://synstarstaffing.com/contact.html', p: '0.8' },
      { loc: 'https://synstarstaffing.com/recruitment-excellence.html', p: '0.8' },
      { loc: 'https://synstarstaffing.com/hr-consultancy.html', p: '0.8' },
      { loc: 'https://synstarstaffing.com/global-recruitment.html', p: '0.8' },
      { loc: 'https://synstarstaffing.com/startup-development.html', p: '0.8' },
      { loc: 'https://synstarstaffing.com/software-development.html', p: '0.8' },
      { loc: 'https://synstarstaffing.com/3pl-warehouse.html', p: '0.8' },
      { loc: 'https://synstarstaffing.com/synstar-360.html', p: '0.8' },
      { loc: 'https://synstarstaffing.com/system-career-academy.html', p: '0.8' }
    ];
    const posts = await Blog.find({ status: 'published' }).select('slug updatedAt').lean();
    const urlsXml = staticUrls.map(u => `  <url><loc>${u.loc}</loc><priority>${u.p}</priority></url>`).join('\n');
    const postsXml = posts.map(p => `  <url><loc>https://synstarstaffing.com/blog/${escHtml(p.slug)}</loc><lastmod>${new Date(p.updatedAt || Date.now()).toISOString().split('T')[0]}</lastmod><priority>0.7</priority></url>`).join('\n');
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n${postsXml}\n</urlset>`);
  } catch (err) {
    res.status(500).send('Sitemap error');
  }
});

app.use(express.static(path.join(__dirname, '..')));

const JWT_SECRET = process.env.JWT_SECRET || 'synstar_super_secret_key_2026';
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/synstar_db';

// Connect to MongoDB & seed default Admin
mongoose.connect(MONGO_URI, { family: 4 })
  .then(async () => {
    console.log('MongoDB connected');
    if (process.env.STORAGE_TTL_ENABLED === 'true') {
      try {
        await Promise.all([
          Session.collection.createIndex({ lastActiveAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 }),
          TrustedDevice.collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
          LoginEvent.collection.createIndex({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 }),
          BrowsingHistory.collection.createIndex({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 })
        ]);
        console.log('Storage TTL indexes ensured');
      } catch (e) {
        console.warn('TTL index setup skipped:', e.message);
      }
    }
    const adminEmail = 'admin@synstarstaffing.com';
    const existingAdmin = await User.findOne({ email: adminEmail });
    if (!existingAdmin) {
      const hashedPassword = await bcrypt.hash('Admin@123', 10);
      await User.create({
        name: 'Syn Star Admin',
        email: adminEmail,
        phone: '+91 9150881630',
        password: hashedPassword,
        role: 'admin'
      });
      console.log('Default Admin seeded.');
    }
  })
  .catch((err) => console.error('MongoDB connection error:', err));

const Session = require('./models/Session');
const LoginEvent = require('./models/LoginEvent');
const TrustedDevice = require('./models/TrustedDevice');
const BrowsingHistory = require('./models/BrowsingHistory');
const JobFunction = require('./models/JobFunction');
const AdminAudit = require('./models/AdminAudit');
const AdminActivity = require('./models/AdminActivity');

function parseCookies(cookieHeader = '') {
  const out = {};
  cookieHeader.split(';').forEach(part => {
    const idx = part.indexOf('=');
    if (idx > 0) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  });
  return out;
}
function hashDeviceToken(raw) {
  return crypto.createHash('sha256').update(String(raw)).digest('hex');
}
function safeEqualHex(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}
function parseDeviceInfo(ua = '') {
  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  let os = 'Device';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows NT 10\.0/i.test(ua)) os = 'Windows 10';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return `${browser} on ${os}`;
}

// Auth Middleware
function authMiddleware(requiredRole) {
  return async (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Unauthorized: No token' });
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      if (decoded.scope === '2fa_setup' && !req.path.startsWith('/api/security/2fa/')) {
        return res.status(403).json({ message: '2FA setup required before accessing this resource' });
      }
      if (requiredRole && decoded.role !== requiredRole) {
        return res.status(403).json({ message: 'Forbidden: Admin access required' });
      }
      if (requiredRole === 'admin' && !decoded.mfa) {
        return res.status(403).json({ message: 'Admin 2FA verification required' });
      }
      if (decoded.sid) {
        const sess = await Session.findById(decoded.sid);
        if (!sess || sess.revoked) {
          return res.status(401).json({ message: 'Session expired or revoked' });
        }
        sess.lastActiveAt = new Date();
        sess.save().catch(() => {});
      }
      req.user = decoded;
      next();
    } catch {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
  };
}

function requireModule(moduleKey, level = 'view') {
  return async (req, res, next) => {
    try {
      const u = await User.findById(req.user.id).select('role adminRole permissions status').lean();
      if (!u || u.status === 'inactive') {
        return res.status(403).json({ message: 'Account deactivated' });
      }
      if (!u.adminRole || u.adminRole === 'super_admin') return next();
      const perm = (u.permissions && u.permissions[moduleKey]) || 'none';
      if (perm === 'full' || (level === 'view' && perm === 'view')) return next();
      return res.status(403).json({ message: 'You do not have access to this module' });
    } catch {
      return res.status(500).json({ message: 'Permission check failed' });
    }
  };
}

// User Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }
    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) return res.status(409).json({ message: 'Email already registered' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, phone, password: hashedPassword, role: 'user' });
    res.status(201).json({ message: 'Registration successful', user: { id: user._id, name: user.name, email: user.email } });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// TOTP (RFC 6238) & Encryption Helpers (zero external deps)
const BASE32_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function generateBase32Secret(len = 20) {
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += BASE32_CHARS[bytes[i] % 32];
  return out;
}
function base32ToBuf(b32) {
  let bits = '';
  for (const c of b32.toUpperCase().replace(/=+$/, '')) {
    const idx = BASE32_CHARS.indexOf(c);
    if (idx >= 0) bits += idx.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}
function verifyTOTP(secret, token, window = 1) {
  if (!secret || !token) return false;
  const code = String(token).trim();
  if (!/^\d{6}$/.test(code)) return false;
  const key = base32ToBuf(secret);
  const step = Math.floor(Date.now() / 30000);
  for (let w = -window; w <= window; w++) {
    const buf = Buffer.alloc(8);
    buf.writeUInt32BE(Math.floor((step + w) / 0x100000000), 0);
    buf.writeUInt32BE((step + w) >>> 0, 4);
    const hmac = crypto.createHmac('sha1', key).update(buf).digest();
    const offset = hmac[hmac.length - 1] & 0x0f;
    const otp = (((hmac[offset] & 0x7f) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3]) % 1000000;
    if (String(otp).padStart(6, '0') === code) return true;
  }
  return false;
}
function encryptSecret(plain) {
  const key = crypto.createHash('sha256').update(JWT_SECRET).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}
function decryptSecret(stored) {
  if (!stored || !stored.includes(':')) return '';
  const [ivHex, tagHex, encHex] = stored.split(':');
  const key = crypto.createHash('sha256').update(JWT_SECRET).digest();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return decipher.update(Buffer.from(encHex, 'hex'), undefined, 'utf8') + decipher.final('utf8');
}

// 2FA Routes
app.post('/api/security/2fa/setup', authMiddleware(), async (req, res) => {
  try {
    const secret = generateBase32Secret(20);
    const otpauth = `otpauth://totp/SynStar:${encodeURIComponent(req.user.email)}?secret=${secret}&issuer=SynStar`;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(otpauth)}`;
    const setupToken = jwt.sign({ id: req.user.id, secret }, JWT_SECRET, { expiresIn: '10m' });
    res.json({ qrUrl, manualKey: secret, setupToken });
  } catch (err) {
    res.status(500).json({ error: 'Failed to setup 2FA' });
  }
});

app.post('/api/security/2fa/verify', authMiddleware(), async (req, res) => {
  try {
    const { code, setupToken } = req.body || {};
    const decoded = jwt.verify(setupToken, JWT_SECRET);
    if (decoded.id !== req.user.id) return res.status(403).json({ error: 'Invalid setup token' });
    if (!verifyTOTP(decoded.secret, code)) return res.status(400).json({ error: 'Invalid 6-digit code' });

    const plainCodes = Array.from({ length: 8 }, () => crypto.randomBytes(4).toString('hex').toUpperCase());
    const hashedCodes = await Promise.all(plainCodes.map(c => bcrypt.hash(c, 10)));

    await User.findByIdAndUpdate(req.user.id, {
      twoFactorEnabled: true,
      twoFactorSecret: encryptSecret(decoded.secret),
      backupCodes: hashedCodes
    });
    res.json({ message: '2FA enabled', backupCodes: plainCodes });
  } catch (err) {
    res.status(400).json({ error: '2FA verification failed or expired' });
  }
});

app.post('/api/security/2fa/disable', authMiddleware(), async (req, res) => {
  try {
    const { password, code } = req.body || {};
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const passOk = await bcrypt.compare(password || '', user.password);
    if (!passOk) return res.status(400).json({ error: 'Incorrect password' });

    const secret = decryptSecret(user.twoFactorSecret);
    if (!verifyTOTP(secret, code)) return res.status(400).json({ error: 'Invalid 2FA code' });

    user.twoFactorEnabled = false;
    user.twoFactorSecret = '';
    user.backupCodes = [];
    await user.save();
    await TrustedDevice.updateMany({ userId: user._id }, { revoked: true });
    res.json({ message: '2FA disabled' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to disable 2FA' });
  }
});

app.post('/api/auth/logout', authMiddleware(), async (req, res) => {
  try {
    if (req.user.sid) {
      await Session.findOneAndUpdate({ _id: req.user.sid, userId: req.user.id }, { revoked: true });
      const act = await AdminActivity.findOne({ sessionId: req.user.sid, logoutAt: null });
      if (act) {
        act.logoutAt = new Date();
        act.logoutType = 'manual';
        act.durationSeconds = Math.max(0, Math.round((act.logoutAt - act.loginAt) / 1000));
        await act.save();
      }
    }
    res.json({ message: 'Logged out' });
  } catch (err) {
    res.status(500).json({ error: 'Logout failed' });
  }
});

// Trusted Devices Routes
app.get('/api/security/trusted-devices', authMiddleware(), async (req, res) => {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const rawTd = cookies.synstar_td;
    const tdHash = rawTd ? hashDeviceToken(rawTd) : '';
    const devices = await TrustedDevice.find({ userId: req.user.id, revoked: false, expiresAt: { $gt: new Date() } }).sort({ lastUsedAt: -1 });
    res.json(devices.map(d => ({
      _id: d._id,
      deviceName: d.deviceName,
      browser: d.browser,
      ip: d.ip,
      lastUsedAt: d.lastUsedAt,
      expiresAt: d.expiresAt,
      isCurrent: tdHash ? safeEqualHex(d.tokenHash, tdHash) : false
    })));
  } catch (err) {
    res.status(500).json({ error: 'Failed to load trusted devices' });
  }
});

app.delete('/api/security/trusted-devices/:id', authMiddleware(), async (req, res) => {
  try {
    await TrustedDevice.findOneAndUpdate({ _id: req.params.id, userId: req.user.id }, { revoked: true });
    res.json({ message: 'Trusted device removed' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to remove trusted device' });
  }
});

app.delete('/api/security/trusted-devices', authMiddleware(), async (req, res) => {
  try {
    await TrustedDevice.updateMany({ userId: req.user.id }, { revoked: true });
    res.clearCookie('synstar_td');
    res.json({ message: 'All trusted devices removed' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to remove trusted devices' });
  }
});

// Data & Storage Settings Routes
app.get('/api/settings/storage-info', authMiddleware(), async (req, res) => {
  try {
    const [user, historyCount, applicationsCount, profile] = await Promise.all([
      User.findById(req.user.id).select('historyPaused pendingDeletionAt'),
      BrowsingHistory.countDocuments({ userId: req.user.id }),
      Application.countDocuments({ userId: req.user.id }),
      Profile.findOne({ userId: req.user.id }).select('resume.fileName')
    ]);
    res.json({
      historyPaused: !!user?.historyPaused,
      pendingDeletionAt: user?.pendingDeletionAt || null,
      historyCount,
      applicationsCount,
      hasResume: !!profile?.resume?.fileName
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load storage info' });
  }
});

app.delete('/api/settings/history', authMiddleware(), async (req, res) => {
  try {
    const { range } = req.body || {};
    const filter = { userId: req.user.id };
    const now = Date.now();
    if (range === '1h') filter.createdAt = { $gte: new Date(now - 60 * 60 * 1000) };
    else if (range === '24h') filter.createdAt = { $gte: new Date(now - 24 * 60 * 60 * 1000) };
    else if (range === '7d') filter.createdAt = { $gte: new Date(now - 7 * 24 * 60 * 60 * 1000) };
    const result = await BrowsingHistory.deleteMany(filter);
    res.json({ deletedCount: result.deletedCount || 0 });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete browsing history' });
  }
});

app.put('/api/settings/history-pause', authMiddleware(), async (req, res) => {
  try {
    const paused = Boolean(req.body?.paused);
    await User.findByIdAndUpdate(req.user.id, { historyPaused: paused });
    res.json({ historyPaused: paused });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update history preference' });
  }
});

const exportTokens = new Map();
app.post('/api/settings/export', authMiddleware(), rateLimit(3, 24 * 60 * 60 * 1000), async (req, res) => {
  try {
    const { password, twoFactorCode } = req.body || {};
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const passOk = await bcrypt.compare(password || '', user.password);
    if (!passOk) return res.status(401).json({ error: 'Incorrect password' });

    if (user.twoFactorEnabled) {
      const secret = decryptSecret(user.twoFactorSecret);
      if (!verifyTOTP(secret, twoFactorCode)) return res.status(401).json({ error: 'Invalid 2FA code' });
    }

    const [profile, applications, browsingHistory, loginHistory] = await Promise.all([
      Profile.findOne({ userId: user._id }).lean(),
      Application.find({ userId: user._id }).lean(),
      BrowsingHistory.find({ userId: user._id }).lean(),
      LoginEvent.find({ userId: user._id }).select('success ip device reason createdAt').lean()
    ]);

    const exportData = {
      exportedAt: new Date().toISOString(),
      account: { name: user.name, email: user.email, phone: user.phone, role: user.role },
      securityPreferences: { twoFactorEnabled: !!user.twoFactorEnabled, loginAlerts: user.loginAlerts !== false, suspiciousAlerts: user.suspiciousAlerts !== false },
      profile: profile ? { personal: profile.personal, education: profile.education, experience: profile.experience, skills: profile.skills, projects: profile.projects, certifications: profile.certifications, resumeFileName: profile.resume?.fileName || null } : null,
      applications,
      browsingHistory,
      loginHistory
    };

    const oneTimeToken = crypto.randomBytes(24).toString('hex');
    exportTokens.set(oneTimeToken, { data: exportData, expiresAt: Date.now() + 10 * 60 * 1000 });
    await LoginEvent.create({ userId: user._id, email: user.email, success: true, ip: req.socket?.remoteAddress || '', device: 'Data Export', reason: 'Data export generated' }).catch(() => {});
    res.json({ downloadUrl: `/api/settings/export/${oneTimeToken}` });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate export' });
  }
});

app.get('/api/settings/export/:token', (req, res) => {
  const entry = exportTokens.get(req.params.token);
  if (!entry || Date.now() > entry.expiresAt) {
    exportTokens.delete(req.params.token);
    return res.status(404).json({ error: 'Export link expired or already used' });
  }
  exportTokens.delete(req.params.token);
  res.setHeader('Content-Disposition', 'attachment; filename="synstar-my-data.json"');
  res.setHeader('Content-Type', 'application/json');
  res.send(JSON.stringify(entry.data, null, 2));
});

app.post('/api/settings/delete-account', authMiddleware(), async (req, res) => {
  try {
    const { confirmText, password, twoFactorCode } = req.body || {};
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.role === 'admin') {
      return res.status(403).json({ error: 'Admin accounts cannot be self-deleted. Please contact another admin.' });
    }
    if (confirmText !== 'DELETE') {
      return res.status(400).json({ error: 'Please type DELETE to confirm.' });
    }
    const passOk = await bcrypt.compare(password || '', user.password);
    if (!passOk) return res.status(401).json({ error: 'Incorrect password' });
    if (user.twoFactorEnabled) {
      const secret = decryptSecret(user.twoFactorSecret);
      if (!verifyTOTP(secret, twoFactorCode)) return res.status(401).json({ error: 'Invalid 2FA code' });
    }

    const scheduledFor = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    user.pendingDeletionAt = scheduledFor;
    await user.save();
    await Promise.all([
      Session.updateMany({ userId: user._id }, { revoked: true }),
      TrustedDevice.updateMany({ userId: user._id }, { revoked: true }),
      LoginEvent.create({ userId: user._id, email: user.email, success: true, ip: req.socket?.remoteAddress || '', device: 'Account Settings', reason: 'Account deletion scheduled' })
    ]);
    sendSecurityEmail(user.email, 'Syn Star Account Deletion Scheduled', `Your account is scheduled for permanent deletion on ${scheduledFor.toDateString()}. Log in before then to cancel.`);
    res.json({ message: 'Account scheduled for deletion', scheduledFor });
  } catch (err) {
    res.status(500).json({ error: 'Failed to schedule account deletion' });
  }
});

app.post('/api/settings/cancel-deletion', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const user = await User.findOne({ email: (email || '').toLowerCase() });
    if (!user) return res.status(404).json({ error: 'User not found' });
    const passOk = await bcrypt.compare(password || '', user.password);
    if (!passOk) return res.status(401).json({ error: 'Incorrect password' });
    user.pendingDeletionAt = null;
    await user.save();
    await LoginEvent.create({ userId: user._id, email: user.email, success: true, ip: req.socket?.remoteAddress || '', device: 'Login', reason: 'Account deletion cancelled' }).catch(() => {});
    res.json({ message: 'Account restored successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to cancel deletion' });
  }
});

// Daily cleanup of expired pending deletions
setInterval(async () => {
  try {
    const expired = await User.find({ pendingDeletionAt: { $lte: new Date() }, role: { $ne: 'admin' } }).select('_id');
    for (const u of expired) {
      await Promise.all([
        Profile.deleteOne({ userId: u._id }),
        Application.deleteMany({ userId: u._id }),
        Session.deleteMany({ userId: u._id }),
        TrustedDevice.deleteMany({ userId: u._id }),
        BrowsingHistory.deleteMany({ userId: u._id }),
        LoginEvent.deleteMany({ userId: u._id }),
        User.deleteOne({ _id: u._id })
      ]);
    }
  } catch (e) {
    console.warn('Deletion cleanup skipped:', e.message);
  }
}, 24 * 60 * 60 * 1000);

// Active Sessions & Login History Routes
app.get('/api/security/sessions', authMiddleware(), async (req, res) => {
  try {
    const sessions = await Session.find({ userId: req.user.id, revoked: false }).sort({ lastActiveAt: -1 });
    res.json(sessions.map(s => ({
      _id: s._id,
      device: s.device,
      ip: s.ip,
      createdAt: s.createdAt,
      lastActiveAt: s.lastActiveAt,
      isCurrent: req.user.sid ? String(s._id) === String(req.user.sid) : false
    })));
  } catch (err) {
    res.status(500).json({ error: 'Failed to load sessions' });
  }
});

app.delete('/api/security/sessions/:id', authMiddleware(), async (req, res) => {
  try {
    await Session.findOneAndUpdate({ _id: req.params.id, userId: req.user.id }, { revoked: true });
    res.json({ message: 'Session revoked' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to revoke session' });
  }
});

app.delete('/api/security/sessions', authMiddleware(), async (req, res) => {
  try {
    const filter = { userId: req.user.id, revoked: false };
    if (req.user.sid) filter._id = { $ne: req.user.sid };
    await Session.updateMany(filter, { revoked: true });
    await TrustedDevice.updateMany({ userId: req.user.id }, { revoked: true });
    res.json({ message: 'All other sessions logged out' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to log out other sessions' });
  }
});

app.get('/api/security/login-history', authMiddleware(), async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const filter = { userId: req.user.id };
    if (req.query.filter === 'success') filter.success = true;
    else if (req.query.filter === 'failed') filter.success = false;
    const [events, total] = await Promise.all([
      LoginEvent.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      LoginEvent.countDocuments(filter)
    ]);
    res.json({ events, total, page, pages: Math.ceil(total / limit) || 1 });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load login history' });
  }
});

// Security Preferences & Rate Limiter
const rateMap = new Map();
function rateLimit(maxHits = 20, windowMs = 15 * 60 * 1000) {
  return (req, res, next) => {
    const key = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'ip') + ':' + req.path;
    const now = Date.now();
    const entry = rateMap.get(key) || { count: 0, resetAt: now + windowMs };
    if (now > entry.resetAt) { entry.count = 0; entry.resetAt = now + windowMs; }
    entry.count++;
    rateMap.set(key, entry);
    if (entry.count > maxHits) return res.status(429).json({ message: 'Too many requests. Please try again later.' });
    next();
  };
}

async function sendSecurityEmail(to, subject, text) {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn('[Security Alert] SMTP not configured; skipping email to', to);
    return;
  }
  try {
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
    await transporter.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text });
  } catch (e) {
    console.warn('[Security Alert] Email skipped:', e.message);
  }
}

app.get('/api/security/preferences', authMiddleware(), async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('twoFactorEnabled loginAlerts suspiciousAlerts');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({
      twoFactorEnabled: !!user.twoFactorEnabled,
      loginAlerts: user.loginAlerts !== false,
      suspiciousAlerts: user.suspiciousAlerts !== false
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load preferences' });
  }
});

app.put('/api/security/preferences', authMiddleware(), async (req, res) => {
  try {
    const { loginAlerts, suspiciousAlerts } = req.body || {};
    const updated = await User.findByIdAndUpdate(
      req.user.id,
      { loginAlerts: Boolean(loginAlerts), suspiciousAlerts: Boolean(suspiciousAlerts) },
      { new: true }
    ).select('twoFactorEnabled loginAlerts suspiciousAlerts');
    res.json({ message: 'Security settings saved', preferences: updated });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save security settings' });
  }
});

// User / Admin Login
// Google OAuth 2.0 Routes
app.get('/api/auth/google', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) return res.status(500).send('GOOGLE_CLIENT_ID not configured');
  const redirectUri = 'http://localhost:' + (process.env.PORT || 5000) + '/api/auth/google/callback';
  const url = 'https://accounts.google.com/o/oauth2/v2/auth?client_id=' + encodeURIComponent(clientId) +
    '&redirect_uri=' + encodeURIComponent(redirectUri) +
    '&response_type=code&scope=' + encodeURIComponent('openid email profile') +
    '&prompt=select_account';
  res.redirect(url);
});

app.get('/api/auth/google/callback', async (req, res) => {
  try {
    const code = req.query.code;
    if (!code) return res.redirect('/login.html');
    const redirectUri = 'http://localhost:' + (process.env.PORT || 5000) + '/api/auth/google/callback';
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code'
      })
    });
    const tokenData = await tokenRes.json();
    if (!tokenData.access_token) return res.redirect('/login.html');
    const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: 'Bearer ' + tokenData.access_token }
    });
    const gUser = await userRes.json();
    if (!gUser.email) return res.redirect('/login.html');
    let user = await User.findOne({ email: gUser.email.toLowerCase() });
    if (!user) {
      const randomPass = await bcrypt.hash(Math.random().toString(36) + Date.now(), 10);
      user = await User.create({
        name: gUser.name || gUser.email.split('@')[0],
        email: gUser.email.toLowerCase(),
        password: randomPass,
        role: 'user'
      });
    }
    const jwtToken = jwt.sign(
      { id: user._id, email: user.email, role: user.role, name: user.name },
      process.env.JWT_SECRET || 'synstar_super_secret_key_2026',
      { expiresIn: '7d' }
    );
    res.send(`<script>localStorage.setItem('synstar_token', ${JSON.stringify(jwtToken)});var r=localStorage.getItem('synstar_redirect')||'/user-dashboard.html';localStorage.removeItem('synstar_redirect');if(r&&!r.startsWith('/')&&!r.startsWith('http'))r='/'+r;window.location.replace(r);</script>`);
  } catch (err) {
    console.error('Google OAuth error:', err);
    res.redirect('/login.html');
  }
});

app.post('/api/auth/login', rateLimit(20, 15 * 60 * 1000), async (req, res) => {
  try {
    const { email, password, expectedRole } = req.body;
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || '';
    const device = parseDeviceInfo(req.headers['user-agent'] || '');
    const user = await User.findOne({ email: (email || '').toLowerCase() });
    if (!user) {
      await LoginEvent.create({ email: (email || '').toLowerCase(), success: false, ip, device, reason: 'Invalid email' }).catch(() => {});
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    if (user.lockUntil && user.lockUntil > new Date()) {
      return res.status(429).json({ message: 'Account locked for 15 minutes due to multiple failed login attempts.' });
    }
    if (user.pendingDeletionAt) {
      return res.json({ pendingDeletion: true, scheduledFor: user.pendingDeletionAt, message: 'Account is scheduled for deletion.' });
    }
    if (expectedRole && user.role !== expectedRole) {
      return res.status(403).json({ message: `Access denied for ${user.role} account` });
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      if (user.failedLoginAttempts >= 5) {
        user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
        user.failedLoginAttempts = 0;
        if (user.suspiciousAlerts !== false) {
          sendSecurityEmail(user.email, 'Syn Star Security Alert: Account Locked', `Your account was locked for 15 minutes after 5 failed login attempts from IP ${ip}.`);
        }
      }
      await user.save();
      await LoginEvent.create({ userId: user._id, email: user.email, success: false, ip, device, reason: 'Invalid password' }).catch(() => {});
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    if (user.role === 'admin' && !user.twoFactorEnabled) {
      const setupToken = jwt.sign({ id: user._id, email: user.email, scope: '2fa_setup' }, JWT_SECRET, { expiresIn: '15m' });
      return res.json({ requires2FASetup: true, setupToken, message: 'Admin 2FA setup required' });
    }

    let usedTrustedDevice = false;
    if (user.twoFactorEnabled) {
      const cookies = parseCookies(req.headers.cookie);
      const rawTd = cookies.synstar_td;
      if (rawTd) {
        const tdHash = hashDeviceToken(rawTd);
        const candidates = await TrustedDevice.find({ userId: user._id, revoked: false, expiresAt: { $gt: new Date() } });
        const matched = candidates.find(c => safeEqualHex(c.tokenHash, tdHash));
        if (matched) {
          usedTrustedDevice = true;
          matched.lastUsedAt = new Date();
          await matched.save();
        }
      }

      if (!usedTrustedDevice) {
        const { twoFactorCode, trustDevice } = req.body;
        if (!twoFactorCode) {
          return res.json({ requires2FA: true, message: '2FA code required' });
        }
        const secret = decryptSecret(user.twoFactorSecret);
        let codeOk = verifyTOTP(secret, twoFactorCode);
        if (!codeOk && Array.isArray(user.backupCodes)) {
          for (let i = 0; i < user.backupCodes.length; i++) {
            if (await bcrypt.compare(String(twoFactorCode).trim().toUpperCase(), user.backupCodes[i])) {
              codeOk = true;
              user.backupCodes.splice(i, 1);
              await user.save();
              break;
            }
          }
        }
        if (!codeOk) {
          await LoginEvent.create({ userId: user._id, email: user.email, success: false, ip, device, reason: 'Invalid 2FA code' }).catch(() => {});
          return res.status(401).json({ message: 'Invalid 2FA or backup code' });
        }
        if (trustDevice) {
          const rawToken = crypto.randomBytes(32).toString('hex');
          const days = user.role === 'admin' ? 7 : 30;
          const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
          await TrustedDevice.create({
            userId: user._id,
            tokenHash: hashDeviceToken(rawToken),
            deviceName: device,
            browser: (req.headers['user-agent'] || '').slice(0, 160),
            ip,
            expiresAt
          });
          res.cookie('synstar_td', rawToken, {
            httpOnly: true,
            sameSite: 'strict',
            secure: process.env.NODE_ENV === 'production',
            maxAge: days * 24 * 60 * 60 * 1000
          });
        }
      }
    }

    let session = await Session.findOne({ userId: user._id, device, ip, revoked: false });
    if (session) {
      session.lastActiveAt = new Date();
      await session.save();
    } else {
      session = await Session.create({ userId: user._id, device, ip });
    }
    await LoginEvent.create({
      userId: user._id,
      email: user.email,
      success: true,
      ip,
      device,
      reason: usedTrustedDevice ? '2FA skipped, trusted device' : ''
    }).catch(() => {});

    if (user.role === 'admin') {
      await AdminActivity.create({
        adminId: user._id,
        nameSnapshot: user.name,
        emailAttempted: user.email,
        result: 'success',
        loginAt: new Date(),
        lastSeenAt: new Date(),
        ip: ip === '::1' || ip === '127.0.0.1' ? 'localhost' : ip,
        userAgent: (req.headers['user-agent'] || '').slice(0, 160),
        deviceName: device,
        sessionId: session._id,
        twoFactorUsed: !!user.twoFactorEnabled && !usedTrustedDevice,
        trustedDeviceUsed: !!usedTrustedDevice
      }).catch(() => {});
      await User.findByIdAndUpdate(user._id, { lastLoginAt: new Date() }).catch(() => {});
    }

    const token = jwt.sign({ id: user._id, name: user.name, email: user.email, role: user.role, sid: session._id, mfa: !!user.twoFactorEnabled }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Company Registration (Public POST)
app.post('/api/company-register', async (req, res) => {
  try {
    const doc = await CompanyRegistration.create(req.body);
    void sendNotificationToConfiguredEmails('Company Registration', doc.toObject ? doc.toObject() : req.body);
    res.status(201).json({ message: 'Company registered successfully', data: doc });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Inquiries / Contact / Feedback (Public POST & GET feedbacks)
app.get('/api/feedbacks', async (req, res) => {
  try {
    const feedbacks = await Inquiry.find({ source: 'feedback' }).sort({ createdAt: -1 });
    res.json(feedbacks);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/inquiries', async (req, res) => {
  try {
    const doc = await Inquiry.create(req.body);
    const notifType = (req.body.source || '').toLowerCase() === 'feedback' ? 'Feedback' : 'Enquiry';
    void sendNotificationToConfiguredEmails(notifType, doc.toObject ? doc.toObject() : req.body);
    res.status(201).json({ message: 'Inquiry submitted successfully', data: doc });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Jobs (Public GET, Admin POST/DELETE)
app.get('/api/jobs', async (req, res) => {
  const jobs = await Job.find().sort({ createdAt: -1 });
  res.json(jobs);
});

app.post('/api/jobs', authMiddleware('admin'), async (req, res) => {
  try {
    const job = await Job.create(req.body);
    res.status(201).json(job);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.put('/api/jobs/:id', authMiddleware('admin'), async (req, res) => {
  const updated = await Job.findByIdAndUpdate(req.params.id, req.body, { new: true });
  res.json(updated);
});

app.delete('/api/jobs/:id', authMiddleware('admin'), async (req, res) => {
  await Job.findByIdAndDelete(req.params.id);
  res.json({ message: 'Job deleted' });
});

// Helper: sanitize string & compute completionPercentage on server
function cleanStr(v) {
  return String(v || '').replace(/[<>]/g, '').trim();
}

function computeCompletion(p) {
  let score = 0;
  const per = p.personal || {};
  if (per.firstName) score += 10;
  if (per.lastName) score += 5;
  if (per.email) score += 10;
  if (per.phone) score += 10;
  if (per.gender) score += 5;
  if (per.city) score += 5;
  if (per.address) score += 5;
  if (p.resume && p.resume.fileName) score += 15;
  if (Array.isArray(p.education) && p.education.some(e => e.institution)) score += 15;
  if (Array.isArray(p.experience) && p.experience.some(e => e.jobTitle)) score += 10;
  if (Array.isArray(p.skills) && p.skills.length > 0) score += 10;
  return Math.min(100, score);
}

// JWT-Protected Profile Routes (Part B)
app.put('/api/auth/account', authMiddleware(), async (req, res) => {
  try {
    const { email, phone, currentPassword, newPassword } = req.body || {};
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (typeof email === 'string' && email.trim()) {
      user.email = email.trim().toLowerCase();
      await Profile.findOneAndUpdate(
        { userId: user._id },
        { $set: { 'personal.email': user.email, updatedAt: new Date() } },
        { upsert: true }
      );
    }

    if (typeof phone === 'string' && phone.trim()) {
      user.phone = phone.trim();
      await Profile.findOneAndUpdate(
        { userId: user._id },
        { $set: { 'personal.phone': phone.trim(), updatedAt: new Date() } },
        { upsert: true }
      );
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ error: 'Current password is required to set a new password.' });
      }
      const valid = await bcrypt.compare(currentPassword, user.password);
      if (!valid) {
        return res.status(400).json({ error: 'Current password is incorrect.' });
      }
      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'New password must be at least 6 characters.' });
      }
      user.password = await bcrypt.hash(newPassword, 10);
      await TrustedDevice.updateMany({ userId: user._id }, { revoked: true });
    }

    await user.save();
    res.json({ message: 'Account updated successfully', phone: user.phone || '' });
  } catch (err) {
    console.error('Account update error:', err.message);
    res.status(500).json({ error: 'Failed to update account' });
  }
});

app.get('/api/profile/me', authMiddleware(), async (req, res) => {
  try {
    const profile = await Profile.findOne({ userId: req.user.id });
    res.json(profile || null);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.put('/api/profile/me', authMiddleware(), async (req, res) => {
  try {
    const body = req.body || {};
    const existing = await Profile.findOne({ userId: req.user.id });

    const personal = {
      firstName: cleanStr(body.personal?.firstName),
      lastName: cleanStr(body.personal?.lastName),
      email: cleanStr(body.personal?.email || req.user.email).toLowerCase(),
      phone: cleanStr(body.personal?.phone),
      gender: ['Male', 'Female', 'Transgender', ''].includes(body.personal?.gender) ? body.personal.gender : '',
      address: cleanStr(body.personal?.address),
      city: cleanStr(body.personal?.city),
      pinCode: cleanStr(body.personal?.pinCode),
      profilePicture: body.personal?.profilePicture || existing?.personal?.profilePicture || '',
      headline: cleanStr(body.personal?.headline),
      github: cleanStr(body.personal?.github),
      linkedin: cleanStr(body.personal?.linkedin),
      portfolio: cleanStr(body.personal?.portfolio),
      objective: cleanStr(body.personal?.objective)
    };

    const education = Array.isArray(body.education) ? body.education.map(e => ({
      degree: cleanStr(e.degree),
      institution: cleanStr(e.institution),
      specialisation: cleanStr(e.specialisation),
      grade: cleanStr(e.grade),
      location: cleanStr(e.location),
      yearOfCompletion: cleanStr(e.yearOfCompletion)
    })) : [];

    const experience = Array.isArray(body.experience) ? body.experience.map(e => ({
      jobTitle: cleanStr(e.jobTitle),
      company: cleanStr(e.company),
      employmentType: cleanStr(e.employmentType),
      location: cleanStr(e.location),
      isCurrent: Boolean(e.isCurrent),
      startMonth: cleanStr(e.startMonth),
      startYear: cleanStr(e.startYear),
      endMonth: e.isCurrent ? '' : cleanStr(e.endMonth),
      endYear: e.isCurrent ? '' : cleanStr(e.endYear)
    })) : [];

    const skills = Array.isArray(body.skills) ? body.skills.slice(0, 5).map(cleanStr).filter(Boolean) : [];
    const resume = body.resume?.fileName ? {
      fileName: cleanStr(body.resume.fileName),
      storedName: existing?.resume?.storedName || crypto.randomBytes(16).toString('hex'),
      mimeType: cleanStr(body.resume.mimeType),
      size: Number(body.resume.size) || 0,
      dataUrl: body.resume.dataUrl || existing?.resume?.dataUrl || '',
      uploadedAt: new Date()
    } : (existing?.resume || {});

    const projects = Array.isArray(body.projects) ? body.projects.map(pr => ({
      title: cleanStr(pr.title),
      techStack: cleanStr(pr.techStack),
      description: cleanStr(pr.description)
    })).filter(pr => pr.title) : [];
    const certifications = Array.isArray(body.certifications) ? body.certifications.map(cleanStr).filter(Boolean) : [];

    const completionPercentage = computeCompletion({ personal, education, experience, skills, resume });

    const updated = await Profile.findOneAndUpdate(
      { userId: req.user.id },
      { userId: req.user.id, personal, education, experience, skills, projects, certifications, resume, completionPercentage },
      { new: true, upsert: true }
    );
    res.json({ message: 'Profile saved', profile: updated });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/profile/resume', authMiddleware(), async (req, res) => {
  try {
    const { fileName, mimeType, size, dataUrl } = req.body || {};
    if (process.env.UPLOAD_LIMITS_ENABLED === 'true') {
      if (Number(size) > 1024 * 1024) {
        return res.status(400).json({ error: 'Resume must be under 1 MB when upload limits are enabled.' });
      }
      if (fileName && !/\.(pdf|docx?)$/i.test(fileName)) {
        return res.status(400).json({ error: 'Only PDF, DOC, or DOCX resumes are allowed.' });
      }
    }
    const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (!allowedTypes.includes(mimeType) && !/\.(pdf|docx?)$/i.test(fileName || '')) {
      return res.status(400).json({ message: 'Only PDF, DOC, DOCX files allowed' });
    }
    if (Number(size) > 3 * 1024 * 1024) {
      return res.status(400).json({ message: 'Resume max size is 3MB' });
    }
    const storedName = crypto.randomBytes(16).toString('hex');
    const resume = { fileName: cleanStr(fileName), storedName, mimeType, size: Number(size), dataUrl, uploadedAt: new Date() };
    const profile = await Profile.findOneAndUpdate(
      { userId: req.user.id },
      { $set: { resume } },
      { new: true, upsert: true }
    );
    profile.completionPercentage = computeCompletion(profile);
    await profile.save();
    res.json({ message: 'Resume uploaded', resume: profile.resume, completionPercentage: profile.completionPercentage });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/profile/picture', authMiddleware(), async (req, res) => {
  try {
    const { size, dataUrl } = req.body || {};
    if (Number(size) > 2 * 1024 * 1024) {
      return res.status(400).json({ message: 'Profile picture max size is 2MB' });
    }
    const profile = await Profile.findOneAndUpdate(
      { userId: req.user.id },
      { $set: { 'personal.profilePicture': dataUrl } },
      { new: true, upsert: true }
    );
    res.json({ message: 'Picture updated', profilePicture: profile.personal.profilePicture });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// User Profile (Save & Get)
app.get('/api/profile', async (req, res) => {
  try {
    const email = (req.query.email || '').toLowerCase();
    if (!email) return res.json(null);
    const profile = await UserProfile.findOne({ email });
    res.json(profile);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/profile', async (req, res) => {
  try {
    const email = (req.body.email || '').toLowerCase();
    if (!email) return res.status(400).json({ message: 'Email is required' });
    const profile = await UserProfile.findOneAndUpdate(
      { email },
      { ...req.body, email },
      { new: true, upsert: true }
    );
    void sendNotificationToConfiguredEmails('Profile', profile?.toObject ? profile.toObject() : req.body);
    res.json({ message: 'Profile saved to MongoDB!', profile });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Job Applications Routes (Phase 3 & 4)
app.get('/api/applications/me', authMiddleware(), async (req, res) => {
  const apps = await Application.find({ userId: req.user.id }).sort({ createdAt: -1 });
  res.json(apps);
});

app.post('/api/applications', authMiddleware(), async (req, res) => {
  try {
    const { jobId, jobTitle } = req.body;
    const exists = await Application.findOne({ userId: req.user.id, jobId });
    if (exists) return res.status(409).json({ message: 'Already applied to this job' });
    const appDoc = await Application.create({ userId: req.user.id, jobId, jobTitle });
    void sendNotificationToConfiguredEmails('Job Application', {
      jobId,
      jobTitle,
      applicantId: req.user.id,
      applicantEmail: req.user.email || '',
    });
    res.status(201).json(appDoc);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Activity Logs APIs
app.get('/api/admin/activity-logs', authMiddleware('admin'), requireModule('activity_logs', 'view'), async (req, res) => {
  try {
    const { search, from, to, result, reason, sort } = req.query || {};
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const filter = {};
    if (result === 'success' || result === 'failed') filter.result = result;
    if (reason) filter.failReason = reason;
    if (from || to) {
      filter.loginAt = {};
      if (from) filter.loginAt.$gte = new Date(from);
      if (to) filter.loginAt.$lte = new Date(to);
    }
    if (search) {
      const rx = new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ nameSnapshot: rx }, { emailAttempted: rx }];
    }
    const sortObj = sort === 'oldest' ? { loginAt: 1 } : sort === 'longest' ? { durationSeconds: -1 } : { loginAt: -1 };
    const [items, total] = await Promise.all([
      AdminActivity.find(filter).sort(sortObj).skip((page - 1) * limit).limit(limit).lean(),
      AdminActivity.countDocuments(filter)
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load activity logs' });
  }
});

app.get('/api/admin/activity-logs/summary', authMiddleware('admin'), requireModule('activity_logs', 'view'), async (req, res) => {
  try {
    const all = await AdminActivity.find().sort({ loginAt: -1 }).limit(1000).lean();
    const totalLogins = all.filter(x => x.result === 'success').length;
    const failedAttempts = all.filter(x => x.result === 'failed').length;
    const onlineNow = all.filter(x => x.result === 'success' && !x.logoutAt).length;
    const finished = all.filter(x => x.result === 'success' && x.durationSeconds > 0);
    const avgDuration = finished.length ? Math.round(finished.reduce((s, x) => s + x.durationSeconds, 0) / finished.length) : 0;

    const failMap = {};
    all.filter(x => x.result === 'failed').forEach(x => {
      const em = x.emailAttempted || 'unknown';
      if (!failMap[em]) failMap[em] = { email: em, name: x.nameSnapshot || 'Unknown', count: 0, lastAt: x.loginAt, reasons: {} };
      failMap[em].count++;
      if (x.failReason) failMap[em].reasons[x.failReason] = (failMap[em].reasons[x.failReason] || 0) + 1;
    });
    const failedByEmail = Object.values(failMap).map(f => ({
      ...f,
      topReason: Object.entries(f.reasons).sort((a, b) => b[1] - a[1])[0]?.[0] || 'unknown'
    }));

    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days.push({
        date: key,
        success: all.filter(x => x.result === 'success' && new Date(x.loginAt).toISOString().slice(0, 10) === key).length,
        failed: all.filter(x => x.result === 'failed' && new Date(x.loginAt).toISOString().slice(0, 10) === key).length
      });
    }
    res.json({ totalLogins, failedAttempts, onlineNow, avgDuration, failedByEmail, series: days });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load summary' });
  }
});

app.get('/api/admin/activity-logs/export.csv', authMiddleware('admin'), requireModule('activity_logs', 'full'), async (req, res) => {
  const rows = await AdminActivity.find().sort({ loginAt: -1 }).limit(10000).lean();
  const safe = v => { const s = String(v ?? '').replace(/"/g, '""'); return /^[=+\-@]/.test(s) ? `"'${s}"` : `"${s}"`; };
  const csv = ['Name,Email,Result,Reason,LoginAt,LogoutAt,DurationSec,IP,Device']
    .concat(rows.map(r => [r.nameSnapshot, r.emailAttempted, r.result, r.failReason, r.loginAt, r.logoutAt || '', r.durationSeconds, r.ip, r.deviceName].map(safe).join(',')))
    .join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="admin-activity-logs.csv"');
  res.send(csv);
});

// Admin Management APIs
app.get('/api/admin/me/permissions', authMiddleware('admin'), async (req, res) => {
  const u = await User.findById(req.user.id).select('adminRole permissions mustChangePassword status').lean();
  if (!u || u.status === 'inactive') return res.status(403).json({ message: 'Account deactivated' });
  const isSuper = !u.adminRole || u.adminRole === 'super_admin';
  res.json({ adminRole: isSuper ? 'super_admin' : u.adminRole, permissions: u.permissions || {}, mustChangePassword: !!u.mustChangePassword });
});

app.get('/api/admin/admins', authMiddleware('admin'), requireModule('admin_mgmt', 'view'), async (req, res) => {
  const { search, role, status } = req.query || {};
  let list = await User.find({ role: 'admin' }).select('-password -twoFactorSecret -backupCodes').sort({ createdAt: 1 }).lean();
  if (search) {
    const q = String(search).toLowerCase();
    list = list.filter(a => (a.name || '').toLowerCase().includes(q) || (a.email || '').toLowerCase().includes(q));
  }
  if (role) list = list.filter(a => (a.adminRole || 'super_admin') === role);
  if (status) list = list.filter(a => (a.status || 'active') === status);
  res.json({ items: list, total: list.length });
});

app.post('/api/admin/admins', authMiddleware('admin'), requireModule('admin_mgmt', 'full'), rateLimit(20, 15 * 60 * 1000), async (req, res) => {
  try {
    const { name, email, mobile, adminRole, permissions, password, mustChangePassword } = req.body || {};
    if (!name || !email || !password) return res.status(400).json({ error: 'Name, email, and password are required' });
    if (password.length < 10 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      return res.status(400).json({ error: 'Password must be 10+ chars with upper, lower, number, and symbol' });
    }
    const actor = await User.findById(req.user.id).select('adminRole').lean();
    const actorIsSuper = !actor?.adminRole || actor.adminRole === 'super_admin';
    if (adminRole === 'super_admin' && !actorIsSuper) return res.status(403).json({ error: 'Only Super Admin can create Super Admins' });

    const exists = await User.findOne({ email: email.toLowerCase().trim() });
    if (exists) return res.status(409).json({ error: 'Email already registered' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const created = await User.create({
      name: cleanStr(name),
      email: email.toLowerCase().trim(),
      phone: cleanStr(mobile),
      password: hashedPassword,
      role: 'admin',
      adminRole: adminRole || 'sub_admin',
      permissions: permissions || {},
      status: 'active',
      createdBy: req.user.id,
      mustChangePassword: mustChangePassword !== false
    });
    await AdminAudit.create({ actorId: req.user.id, action: 'CREATE_ADMIN', targetId: created._id, after: { email: created.email, adminRole: created.adminRole }, ip: req.socket?.remoteAddress || '' }).catch(() => {});
    sendSecurityEmail(created.email, 'Syn Star Admin Account Created', 'Your admin account has been created. Log in at http://localhost:5000/admin-login.html');
    res.status(201).json({ _id: created._id, name: created.name, email: created.email, adminRole: created.adminRole, status: created.status });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create admin' });
  }
});

app.put('/api/admin/admins/:id', authMiddleware('admin'), requireModule('admin_mgmt', 'full'), async (req, res) => {
  try {
    if (req.params.id === req.user.id) return res.status(403).json({ error: 'Cannot edit your own role or account here' });
    const target = await User.findById(req.params.id);
    if (!target || target.role !== 'admin') return res.status(404).json({ error: 'Admin not found' });
    if (target.email === 'admin@synstarstaffing.com' && req.body.adminRole && req.body.adminRole !== 'super_admin') {
      return res.status(403).json({ error: 'Cannot demote the owner account' });
    }
    const before = { adminRole: target.adminRole, permissions: target.permissions };
    if (req.body.name) target.name = cleanStr(req.body.name);
    if (req.body.mobile) target.phone = cleanStr(req.body.mobile);
    if (req.body.adminRole) target.adminRole = req.body.adminRole;
    if (req.body.permissions) target.permissions = req.body.permissions;
    await target.save();
    await AdminAudit.create({ actorId: req.user.id, action: 'UPDATE_ADMIN', targetId: target._id, before, after: { adminRole: target.adminRole, permissions: target.permissions }, ip: req.socket?.remoteAddress || '' }).catch(() => {});
    res.json({ message: 'Admin updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update admin' });
  }
});

app.patch('/api/admin/admins/:id/status', authMiddleware('admin'), requireModule('admin_mgmt', 'full'), async (req, res) => {
  if (req.params.id === req.user.id) return res.status(403).json({ error: 'Cannot deactivate your own account' });
  const target = await User.findById(req.params.id);
  if (!target || target.role !== 'admin') return res.status(404).json({ error: 'Admin not found' });
  if (target.email === 'admin@synstarstaffing.com') return res.status(403).json({ error: 'Cannot deactivate owner account' });
  target.status = target.status === 'inactive' ? 'active' : 'inactive';
  await target.save();
  if (target.status === 'inactive') {
    await Promise.all([Session.updateMany({ userId: target._id }, { revoked: true }), TrustedDevice.updateMany({ userId: target._id }, { revoked: true })]);
  }
  await AdminAudit.create({ actorId: req.user.id, action: 'TOGGLE_STATUS', targetId: target._id, after: { status: target.status }, ip: req.socket?.remoteAddress || '' }).catch(() => {});
  res.json({ status: target.status });
});

app.delete('/api/admin/admins/:id', authMiddleware('admin'), requireModule('admin_mgmt', 'full'), async (req, res) => {
  if (req.params.id === req.user.id) return res.status(403).json({ error: 'Cannot delete your own account' });
  const target = await User.findById(req.params.id);
  if (!target || target.role !== 'admin') return res.status(404).json({ error: 'Admin not found' });
  if (target.email === 'admin@synstarstaffing.com') return res.status(403).json({ error: 'Cannot delete owner account' });
  await Promise.all([
    Session.deleteMany({ userId: target._id }),
    TrustedDevice.deleteMany({ userId: target._id }),
    User.deleteOne({ _id: target._id })
  ]);
  await AdminAudit.create({ actorId: req.user.id, action: 'DELETE_ADMIN', targetId: target._id, before: { email: target.email }, ip: req.socket?.remoteAddress || '' }).catch(() => {});
  res.json({ message: 'Admin deleted' });
});

// Job Functions Routes
app.get('/api/admin/job-functions', authMiddleware('admin'), requireModule('jobs', 'view'), async (req, res) => {
  const list = await JobFunction.find().sort({ name: 1 }).lean();
  res.json(list);
});

app.post('/api/admin/job-functions', authMiddleware('admin'), async (req, res) => {
  const name = cleanStr(req.body?.name);
  if (!name) return res.status(400).json({ error: 'Name required' });
  const active = req.body?.active !== false && req.body?.status !== 'Inactive';
  const doc = await JobFunction.create({ name, active });
  res.status(201).json(doc);
});

app.put('/api/admin/job-functions/:id', authMiddleware('admin'), async (req, res) => {
  const update = {};
  if (req.body?.name) update.name = cleanStr(req.body.name);
  if (typeof req.body?.active === 'boolean') update.active = req.body.active;
  const updated = await JobFunction.findByIdAndUpdate(req.params.id, update, { new: true });
  res.json(updated);
});

app.delete('/api/admin/job-functions/:id', authMiddleware('admin'), async (req, res) => {
  await JobFunction.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
});

// Admin User Management Routes
app.get('/api/admin/users', authMiddleware('admin'), requireModule('users', 'view'), async (req, res) => {
  try {
    const { search, city, gender, hasResume } = req.query || {};
    const users = await User.find({ role: { $ne: 'admin' } }).select('-password -twoFactorSecret -backupCodes').sort({ createdAt: -1 }).lean();
    const profiles = await Profile.find().lean();
    const profMap = new Map(profiles.map(p => [String(p.userId), p]));

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    let withResume = 0, male = 0, female = 0, thisMonth = 0;

    let items = users.map(u => {
      const p = profMap.get(String(u._id)) || null;
      const hasR = !!(p?.resume?.fileName);
      const g = p?.personal?.gender || '';
      if (hasR) withResume++;
      if (g === 'Male') male++;
      if (g === 'Female') female++;
      if (new Date(u.createdAt) >= monthStart) thisMonth++;
      return { ...u, profile: p, hasResume: hasR, gender: g, city: p?.personal?.city || '', completion: p?.completionPercentage || 0 };
    });

    const stats = { total: users.length, withResume, male, female, thisMonth };

    if (search) {
      const q = String(search).toLowerCase();
      items = items.filter(u => (u.name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q) || (u.phone || '').toLowerCase().includes(q));
    }
    if (city) items = items.filter(u => u.city.toLowerCase().includes(String(city).toLowerCase()));
    if (gender) items = items.filter(u => u.gender === gender);
    if (hasResume === 'yes') items = items.filter(u => u.hasResume);
    if (hasResume === 'no') items = items.filter(u => !u.hasResume);

    res.json({ stats, items });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load users' });
  }
});

app.patch('/api/admin/users/:id/block', authMiddleware('admin'), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.role === 'admin') return res.status(403).json({ error: 'Cannot block an admin' });
    user.lockUntil = user.lockUntil ? null : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    await user.save();
    res.json({ blocked: !!user.lockUntil });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update user' });
  }
});

app.delete('/api/admin/inquiries/:id', authMiddleware('admin'), async (req, res) => {
  await Inquiry.findByIdAndDelete(req.params.id);
  res.json({ message: 'Inquiry deleted' });
});

app.delete('/api/admin/users/:id', authMiddleware('admin'), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.role === 'admin') return res.status(403).json({ error: 'Cannot delete an admin account' });
    await Promise.all([
      Profile.deleteOne({ userId: user._id }),
      Application.deleteMany({ userId: user._id }),
      Session.deleteMany({ userId: user._id }),
      TrustedDevice.deleteMany({ userId: user._id }),
      User.deleteOne({ _id: user._id })
    ]);
    res.json({ message: 'User deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

app.get('/api/admin/applications', authMiddleware('admin'), requireModule('resumes', 'view'), async (req, res) => {
  try {
    const { status, search, startDate, endDate, sort } = req.query || {};
    const allApps = await Application.find().populate('userId', 'name email phone').populate('jobId', 'jobType location salary').sort({ createdAt: sort === 'oldest' ? 1 : -1 }).lean();
    const userIds = allApps.map(a => a.userId?._id).filter(Boolean);
    const profiles = await Profile.find({ userId: { $in: userIds } }).lean();
    const profMap = new Map(profiles.map(p => [String(p.userId), p]));

    const counts = { All: allApps.length, Pending: 0, Reviewed: 0, Shortlisted: 0, Selected: 0, Rejected: 0 };
    allApps.forEach(a => { const st = a.status || 'Pending'; if (counts[st] !== undefined) counts[st]++; });

    let filtered = allApps.map(a => ({ ...a, profile: profMap.get(String(a.userId?._id)) || null }));
    if (status && status !== 'All') filtered = filtered.filter(a => (a.status || 'Pending') === status);
    if (search) {
      const q = String(search).toLowerCase();
      filtered = filtered.filter(a =>
        (a.userId?.name || '').toLowerCase().includes(q) ||
        (a.userId?.email || '').toLowerCase().includes(q) ||
        (a.jobTitle || '').toLowerCase().includes(q) ||
        (a.company || '').toLowerCase().includes(q)
      );
    }
    if (startDate) filtered = filtered.filter(a => new Date(a.createdAt) >= new Date(startDate));
    if (endDate) filtered = filtered.filter(a => new Date(a.createdAt) <= new Date(endDate + 'T23:59:59'));

    res.json({ items: filtered, total: filtered.length, counts });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load applications' });
  }
});

app.delete('/api/admin/reset-all-data', authMiddleware('admin'), async (req, res) => {
  await Promise.all([
    User.deleteMany({ role: { $ne: 'admin' } }),
    Profile.deleteMany({}),
    Application.deleteMany({}),
    Job.deleteMany({}),
    CompanyRegistration.deleteMany({}),
    Inquiry.deleteMany({}),
    Feedback.deleteMany({})
  ]);
  res.json({ message: 'All non-admin test data cleared' });
});

app.delete('/api/admin/applications', authMiddleware('admin'), async (req, res) => {
  const r = await Application.deleteMany({});
  res.json({ deletedCount: r.deletedCount || 0 });
});

app.delete('/api/admin/applications/:id', authMiddleware('admin'), async (req, res) => {
  await Application.findByIdAndDelete(req.params.id);
  res.json({ message: 'Application deleted' });
});

app.patch('/api/admin/applications/:id', authMiddleware('admin'), async (req, res) => {
  try {
    if (req.params.id === 'new' && req.body.userId) {
      const created = await Application.create({
        userId: req.body.userId,
        jobId: new mongoose.Types.ObjectId(),
        jobTitle: req.body.jobTitle || 'Profile Submitted',
        company: req.body.company || 'Syn Star',
        status: req.body.status || 'Pending'
      });
      return res.json(created);
    }
    const update = {};
    if (req.body.status) update.status = req.body.status;
    if (typeof req.body.recruiterNote === 'string') update.recruiterNote = req.body.recruiterNote;
    const updated = await Application.findByIdAndUpdate(req.params.id, update, { new: true });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update application' });
  }
});

// Admin-Only Candidate Routes (Part C)
app.get('/api/admin/candidates', authMiddleware('admin'), async (req, res) => {
  try {
    const { search = '', skill = '', city = '', minCompletion = 0, page = 1, limit = 12 } = req.query;
    const query = {};
    if (search) {
      const rx = new RegExp(cleanStr(search), 'i');
      query.$or = [
        { 'personal.firstName': rx },
        { 'personal.lastName': rx },
        { 'personal.email': rx },
        { 'personal.city': rx },
        { skills: rx }
      ];
    }
    if (skill) query.skills = new RegExp(cleanStr(skill), 'i');
    if (city) query['personal.city'] = new RegExp(cleanStr(city), 'i');
    if (Number(minCompletion) > 0) query.completionPercentage = { $gte: Number(minCompletion) };

    const skip = (Number(page) - 1) * Number(limit);
    const [items, total] = await Promise.all([
      Profile.find(query).sort({ updatedAt: -1 }).skip(skip).limit(Number(limit)),
      Profile.countDocuments(query)
    ]);
    res.json({ items, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/admin/candidates/export', authMiddleware('admin'), async (req, res) => {
  try {
    const list = await Profile.find().sort({ updatedAt: -1 });
    const rows = [
      ['First Name', 'Last Name', 'Email', 'Phone', 'City', 'Gender', 'Completion %', 'Skills', 'Resume'].join(',')
    ];
    list.forEach(p => {
      const per = p.personal || {};
      rows.push([
        `"${per.firstName || ''}"`,
        `"${per.lastName || ''}"`,
        `"${per.email || ''}"`,
        `"${per.phone || ''}"`,
        `"${per.city || ''}"`,
        `"${per.gender || ''}"`,
        p.completionPercentage || 0,
        `"${(p.skills || []).join('; ')}"`,
        `"${p.resume?.fileName || ''}"`
      ].join(','));
    });
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="synstar-candidates.csv"');
    res.send(rows.join('\n'));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/admin/candidates/:id', authMiddleware('admin'), async (req, res) => {
  try {
    const profile = await Profile.findById(req.params.id);
    if (!profile) return res.status(404).json({ message: 'Candidate not found' });
    res.json(profile);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/admin/candidates/:id/resume', authMiddleware('admin'), async (req, res) => {
  try {
    const profile = await Profile.findById(req.params.id);
    if (!profile || !profile.resume?.dataUrl) {
      return res.status(404).json({ message: 'Resume not found' });
    }
    res.json({ fileName: profile.resume.fileName, dataUrl: profile.resume.dataUrl });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.delete('/api/admin/candidates/:id', authMiddleware('admin'), async (req, res) => {
  try {
    await Profile.findByIdAndDelete(req.params.id);
    res.json({ message: 'Candidate deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Admin Dashboard Data & Status Updates
app.get('/api/admin/storage-info', authMiddleware('admin'), async (req, res) => {
  try {
    const db = mongoose.connection.db;
    const stats = await db.stats();
    const limitBytes = 512 * 1024 * 1024;
    const totalBytes = (stats.dataSize || 0) + (stats.indexSize || 0);
    const totalSizeMB = +(totalBytes / (1024 * 1024)).toFixed(2);
    const percentUsed = +((totalBytes / limitBytes) * 100).toFixed(2);
    const cols = await db.listCollections().toArray();
    const collections = await Promise.all(cols.map(async c => {
      try {
        const cs = await db.command({ collStats: c.name });
        return { name: c.name, count: cs.count || 0, sizeMB: +(((cs.size || 0) + (cs.totalIndexSize || 0)) / (1024 * 1024)).toFixed(3) };
      } catch {
        return { name: c.name, count: 0, sizeMB: 0 };
      }
    }));
    res.json({ totalSizeMB, limitMB: 512, percentUsed, collections });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load storage info' });
  }
});

app.get('/api/admin/dashboard', authMiddleware('admin'), async (req, res) => {
  const [registrations, inquiries, jobs, usersCount, profiles] = await Promise.all([
    CompanyRegistration.find().sort({ createdAt: -1 }),
    Inquiry.find().sort({ createdAt: -1 }),
    Job.find().sort({ createdAt: -1 }),
    User.countDocuments({ role: 'user' }),
    UserProfile.find().sort({ updatedAt: -1 })
  ]);
  res.json({
    stats: {
      registrations: registrations.length,
      inquiries: inquiries.length,
      jobs: jobs.length,
      users: usersCount,
      profiles: profiles.length
    },
    registrations,
    inquiries,
    jobs,
    profiles
  });
});

app.patch('/api/admin/registrations/:id', authMiddleware('admin'), async (req, res) => {
  const updated = await CompanyRegistration.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status },
    { new: true }
  );
  res.json(updated);
});

app.delete('/api/admin/registrations/:id', authMiddleware('admin'), async (req, res) => {
  await CompanyRegistration.findByIdAndDelete(req.params.id);
  res.json({ message: 'Company registration deleted' });
});

app.patch('/api/admin/inquiries/:id', authMiddleware('admin'), async (req, res) => {
  const updated = await Inquiry.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status },
    { new: true }
  );
  res.json(updated);
});

// Email Configuration CRUD APIs
app.get('/api/admin/email-config', authMiddleware('admin'), requireModule('email_config', 'view'), async (req, res) => {
  try {
    const q = (req.query.search || '').trim();
    const filter = q
      ? { $or: [{ name: { $regex: q, $options: 'i' } }, { email: { $regex: q, $options: 'i' } }] }
      : {};
    const items = await EmailConfig.find(filter).sort({ created_at: -1 }).lean();
    res.json({ items, total: items.length, configured: items.filter((i) => i.is_active).length });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/admin/email-config/:id', authMiddleware('admin'), requireModule('email_config', 'view'), async (req, res) => {
  try {
    const doc = await EmailConfig.findById(req.params.id).lean();
    if (!doc) return res.status(404).json({ message: 'Email configuration not found' });
    res.json(doc);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.post('/api/admin/email-config', authMiddleware('admin'), requireModule('email_config', 'full'), async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!name || !email) return res.status(400).json({ message: 'Name and email address are required' });
    if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: 'Please enter a valid email address' });

    const exists = await EmailConfig.findOne({ email });
    if (exists) return res.status(409).json({ message: 'This email address is already configured' });

    const doc = await EmailConfig.create({ name, email, is_active: true });
    res.status(201).json(doc);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.put('/api/admin/email-config/:id', authMiddleware('admin'), requireModule('email_config', 'full'), async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!name || !email) return res.status(400).json({ message: 'Name and email address are required' });
    if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: 'Please enter a valid email address' });

    const dup = await EmailConfig.findOne({ email, _id: { $ne: req.params.id } });
    if (dup) return res.status(409).json({ message: 'This email address is already configured' });

    const updated = await EmailConfig.findByIdAndUpdate(
      req.params.id,
      { name, email, ...(typeof req.body.is_active === 'boolean' ? { is_active: req.body.is_active } : {}) },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ message: 'Email configuration not found' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.delete('/api/admin/email-config/:id', authMiddleware('admin'), requireModule('email_config', 'full'), async (req, res) => {
  try {
    const deleted = await EmailConfig.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Email configuration not found' });
    res.json({ message: 'Email configuration deleted' });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Reports APIs
const REPORT_MODELS = {
  company_reg: { model: () => CompanyRegistration, dateField: 'createdAt', searchFields: ['companyName', 'contactPerson', 'email', 'industry'] },
  enquiries: { model: () => Inquiry, baseFilter: { source: { $ne: 'feedback' } }, dateField: 'createdAt', searchFields: ['name', 'email', 'phone', 'subject', 'message'] },
  feedback: { model: () => Inquiry, baseFilter: { source: 'feedback' }, dateField: 'createdAt', searchFields: ['name', 'email', 'message'] },
  profiles: { model: () => UserProfile, dateField: 'updatedAt', searchFields: ['firstName', 'lastName', 'email', 'phone', 'skills'] },
  applications: { model: () => Application, dateField: 'createdAt', searchFields: ['jobTitle', 'status'] },
  email_config: { model: () => EmailConfig, dateField: 'created_at', searchFields: ['name', 'email'] },
  jobs: { model: () => Job, dateField: 'createdAt', searchFields: ['title', 'company', 'location', 'jobType'] },
};

app.get('/api/admin/reports/summary', authMiddleware('admin'), requireModule('reports', 'view'), async (req, res) => {
  try {
    const summary = {};
    let totalRecords = 0;
    let latestDate = null;

    for (const [key, cfg] of Object.entries(REPORT_MODELS)) {
      const M = cfg.model();
      const filter = cfg.baseFilter || {};
      const [count, latestDoc] = await Promise.all([
        M.countDocuments(filter),
        M.findOne(filter).sort({ [cfg.dateField]: -1 }).select(cfg.dateField).lean(),
      ]);
      const latest = latestDoc ? latestDoc[cfg.dateField] : null;
      summary[key] = { count, latest };
      totalRecords += count;
      if (latest && (!latestDate || new Date(latest) > new Date(latestDate))) {
        latestDate = latest;
      }
    }

    res.json({ modules: summary, totalRecords, latestDate });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/admin/reports/:module', authMiddleware('admin'), requireModule('reports', 'view'), async (req, res) => {
  try {
    const cfg = REPORT_MODELS[req.params.module];
    if (!cfg) return res.status(404).json({ message: 'Unknown report module' });

    const { search, startDate, endDate, status, order } = req.query || {};
    const filter = { ...(cfg.baseFilter || {}) };

    if (search && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = cfg.searchFields.map((f) => ({ [f]: rx }));
    }
    if (status && status.trim()) {
      filter.status = status.trim();
    }
    if (startDate || endDate) {
      filter[cfg.dateField] = {};
      if (startDate) filter[cfg.dateField].$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter[cfg.dateField].$lte = end;
      }
    }

    const sortDir = order === 'asc' ? 1 : -1;
    const items = await cfg.model().find(filter).sort({ [cfg.dateField]: sortDir }).limit(5000).lean();
    res.json({ module: req.params.module, items, total: items.length });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

const PORT = process.env.PORT || 5000;
// ==========================================
// BLOG SYSTEM (MongoDB + SSR + Dynamic Sitemap)
// ==========================================
const BlogSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  excerpt: { type: String, default: '', trim: true },
  content: { type: String, required: true },
  category: { type: String, default: 'Recruitment', trim: true },
  author: { type: String, default: 'Syn Star Editorial', trim: true },
  featuredImage: { type: String, default: '' },
  imageAlt: { type: String, default: '' },
  metaTitle: { type: String, default: '' },
  metaDescription: { type: String, default: '' },
  faqs: [{ question: String, answer: String }],
  status: { type: String, enum: ['draft', 'published'], default: 'draft' }
}, { timestamps: true });

const Blog = mongoose.model('Blog', BlogSchema);

function makeSlug(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function escHtml(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

let sanitizeHtmlLib = null;
try { sanitizeHtmlLib = require('sanitize-html'); } catch (_) {}

function sanitizeBlogHtml(html) {
  const raw = String(html || '');
  if (sanitizeHtmlLib) {
    return sanitizeHtmlLib(raw, {
      allowedTags: ['h2', 'h3', 'h4', 'p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'a', 'blockquote', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'img', 'hr', 'code', 'pre'],
      allowedAttributes: {
        a: ['href', 'title', 'target', 'rel'],
        img: ['src', 'alt', 'width', 'height', 'loading']
      },
      allowedSchemes: ['http', 'https', 'mailto', 'tel'],
      allowedSchemesByTag: { img: ['https', 'data'] },
      transformTags: {
        a: (tagName, attribs) => {
          if (attribs.target === '_blank') attribs.rel = 'noopener noreferrer';
          return { tagName, attribs };
        }
      }
    });
  }
  return raw
    .replace(/<(script|style|iframe|svg|object|embed|form|input)[\s\S]*?>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|svg|object|embed|form|input)[^>]*\/?>/gi, '')
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

function validateFeaturedImage(dataUrl) {
  if (!dataUrl) return null;
  const m = String(dataUrl).match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return 'Featured image must be PNG, JPEG, or WebP base64';
  const bytes = Buffer.from(m[2], 'base64').length;
  if (bytes > 300 * 1024) return 'Featured image exceeds 300 KB server limit';
  return null;
}

// Admin Blog APIs
app.get('/api/admin/blogs', authMiddleware('admin'), async (req, res) => {
  try {
    const blogs = await Blog.find().sort({ createdAt: -1 });
    res.json(blogs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/blogs/:id', authMiddleware('admin'), async (req, res) => {
  try {
    const blog = await Blog.findById(req.params.id);
    if (!blog) return res.status(404).json({ error: 'Not found' });
    res.json(blog);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/blogs', authMiddleware('admin'), express.json({ limit: '1mb' }), async (req, res) => {
  try {
    const b = req.body || {};
    if (!b.title || !b.content) return res.status(400).json({ error: 'Title and content are required' });
    const imgErr = validateFeaturedImage(b.featuredImage);
    if (imgErr) return res.status(400).json({ error: imgErr });
    let slug = makeSlug(b.slug || b.title);
    if (!slug) slug = 'post-' + Date.now();
    let uniqueSlug = slug;
    let n = 1;
    while (await Blog.findOne({ slug: uniqueSlug })) {
      uniqueSlug = `${slug}-${n++}`;
    }
    const blog = await Blog.create({
      title: String(b.title).trim(),
      slug: uniqueSlug,
      excerpt: String(b.excerpt || '').trim(),
      content: sanitizeBlogHtml(b.content),
      category: String(b.category || 'Recruitment').trim(),
      author: String(b.author || 'Syn Star Editorial').trim(),
      featuredImage: String(b.featuredImage || ''),
      imageAlt: String(b.imageAlt || b.title).trim(),
      metaTitle: String(b.metaTitle || b.title).slice(0, 60).trim(),
      metaDescription: String(b.metaDescription || b.excerpt || '').slice(0, 160).trim(),
      faqs: Array.isArray(b.faqs) ? b.faqs.filter(f => f && f.question && f.answer) : [],
      status: b.status === 'published' ? 'published' : 'draft'
    });
    res.status(201).json(blog);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/admin/blogs/:id', authMiddleware('admin'), express.json({ limit: '1mb' }), async (req, res) => {
  try {
    const b = req.body || {};
    if (b.featuredImage !== undefined) {
      const imgErr = validateFeaturedImage(b.featuredImage);
      if (imgErr) return res.status(400).json({ error: imgErr });
    }
    const existing = await Blog.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Not found' });
    const nextSlug = b.slug ? makeSlug(b.slug) : existing.slug;
    const updated = await Blog.findByIdAndUpdate(req.params.id, {
      title: String(b.title || existing.title).trim(),
      slug: nextSlug || existing.slug,
      excerpt: String(b.excerpt ?? existing.excerpt).trim(),
      content: b.content !== undefined ? sanitizeBlogHtml(b.content) : existing.content,
      category: String(b.category || existing.category).trim(),
      author: String(b.author || existing.author).trim(),
      featuredImage: b.featuredImage !== undefined ? String(b.featuredImage) : existing.featuredImage,
      imageAlt: String(b.imageAlt ?? existing.imageAlt).trim(),
      metaTitle: String(b.metaTitle ?? existing.metaTitle).slice(0, 60).trim(),
      metaDescription: String(b.metaDescription ?? existing.metaDescription).slice(0, 160).trim(),
      faqs: Array.isArray(b.faqs) ? b.faqs.filter(f => f && f.question && f.answer) : existing.faqs,
      status: b.status === 'published' ? 'published' : 'draft'
    }, { new: true });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/blogs/:id', authMiddleware('admin'), async (req, res) => {
  try {
    await Blog.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Serve decoded base64 blog featured image as a real image file
app.get('/blog-image/:slug', async (req, res) => {
  try {
    const post = await Blog.findOne({ slug: req.params.slug, status: 'published' }).select('featuredImage').lean();
    if (!post || !post.featuredImage) return res.status(404).send('Not found');
    const m = String(post.featuredImage).match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return res.status(404).send('Invalid image');
    const buf = Buffer.from(m[2], 'base64');
    res.set('Content-Type', 'image/' + m[1]);
    res.set('Cache-Control', 'public, max-age=86400');
    res.send(buf);
  } catch (err) {
    res.status(500).send('Image error');
  }
});

// Shared Public Header & Footer for SSR Blog Pages
const blogNavHtml = `<header class="navbar"><div class="container navbar-inner"><a href="/index.html" class="brand"><img src="/images/synstar-logo.jpg" alt="Syn Star" class="brand-logo" /></a><nav class="nav-links"><a href="/index.html">Home</a><a href="/about.html">About Us</a><a href="/services.html">Services</a><a href="/jobs.html">Jobs</a><a href="/company-registration.html">Partner With Us</a><a href="/blog" class="active">Blog</a><a href="/contact.html">Contact Us</a></nav></div></header>`;
const blogFooterHtml = `<footer class="footer"><div class="container"><p style="text-align:center;padding:24px 0;margin:0;">&copy; 2026 Syn Star Staffing and Software Solutions Pvt Ltd. All rights reserved.</p></div></footer><script src="/js/ui.js"></script>`;

// SSR Public Blog List (/blog)
app.get('/blog', async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const perPage = 9;
    const total = await Blog.countDocuments({ status: 'published' });
    const posts = await Blog.find({ status: 'published' }).sort({ createdAt: -1 }).skip((page - 1) * perPage).limit(perPage).lean();
    const totalPages = Math.ceil(total / perPage);

    const cardsHtml = posts.length
      ? `<div class="cards-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:24px;">` +
        posts.map(p => `<article class="card" style="padding:22px;border-radius:16px;"><a href="/blog/${escHtml(p.slug)}" style="text-decoration:none;color:inherit;">${p.featuredImage ? `<img src="${escHtml(p.featuredImage)}" alt="${escHtml(p.imageAlt || p.title)}" width="400" height="220" loading="lazy" style="width:100%;height:190px;object-fit:cover;border-radius:10px;margin-bottom:14px;" />` : ''}<span class="section-tag">${escHtml(p.category)}</span><h2 style="font-size:20px;margin:8px 0;">${escHtml(p.title)}</h2><p style="font-size:14px;opacity:0.85;">${escHtml(p.excerpt)}</p><small style="opacity:0.7;">${new Date(p.createdAt).toDateString()}</small></a></article>`).join('') +
        `</div>`
      : `<div style="text-align:center;padding:60px 20px;"><h2>Coming Soon</h2><p>Our staffing, HR, and technology insights are on the way.</p></div>`;

    const pagHtml = totalPages > 1
      ? `<div style="display:flex;justify-content:center;gap:10px;margin-top:36px;">${Array.from({ length: totalPages }, (_, i) => `<a href="/blog?page=${i + 1}" class="btn-pill" style="padding:8px 16px;">${i + 1}</a>`).join('')}</div>`
      : '';

    res.send(`<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /><title>Blog | Syn Star Staffing Chennai</title><meta name="description" content="Read expert insights on IT staffing, HR consultancy, 3PL warehouse operations, and custom software development from Syn Star in Chennai." /><link rel="canonical" href="https://synstarstaffing.com/blog" /><meta property="og:title" content="Blog | Syn Star Staffing Chennai" /><meta property="og:description" content="Read expert insights on IT staffing, HR consultancy, 3PL warehouse operations, and custom software development from Syn Star in Chennai." /><meta property="og:url" content="https://synstarstaffing.com/blog" /><meta property="og:site_name" content="Syn Star Staffing and Software Solutions Pvt Ltd" /><meta property="og:image" content="https://synstarstaffing.com/images/synstar-logo.jpg" /><meta name="twitter:card" content="summary_large_image" /><meta name="twitter:image" content="https://synstarstaffing.com/images/synstar-logo.jpg" /><link rel="stylesheet" href="/styles.css" /></head><body>${blogNavHtml}<section class="about-hero" style="padding:72px 0;text-align:center;"><div class="container"><span class="section-tag">INSIGHTS &amp; UPDATES</span><h1>Blog</h1><p>Insights on recruitment, HR strategy, 3PL operations, and software solutions.</p></div></section><main class="container" style="padding:48px 16px 80px;">${cardsHtml}${pagHtml}</main>${blogFooterHtml}</body></html>`);
  } catch (err) {
    res.status(500).send('Error loading blog');
  }
});

// SSR Public Blog Post (/blog/:slug)
app.get('/blog/:slug', async (req, res) => {
  try {
    const post = await Blog.findOne({ slug: req.params.slug }).lean();
    if (!post || post.status !== 'published') {
      return res.status(404).send(`<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><meta name="robots" content="noindex, follow" /><title>404 — Post Not Found | Syn Star</title><link rel="stylesheet" href="/styles.css" /></head><body style="text-align:center;padding:80px 20px;"><h1>Post Not Found</h1><p>This blog post is unavailable.</p><a href="/blog" class="btn-pill">Back to Blog</a></body></html>`);
    }
    const related = await Blog.find({ status: 'published', category: post.category, _id: { $ne: post._id } }).limit(3).lean();
    const metaTitle = escHtml(post.metaTitle || post.title);
    const metaDesc = escHtml(post.metaDescription || post.excerpt || post.title);
    const canonical = `https://synstarstaffing.com/blog/${escHtml(post.slug)}`;

    const postImgUrl = post.featuredImage ? `https://synstarstaffing.com/blog-image/${escHtml(post.slug)}` : 'https://synstarstaffing.com/images/synstar-logo.jpg';
    const postImgAlt = escHtml(post.imageAlt || post.title);

    const articleSchema = {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: post.title,
      author: { '@type': 'Person', name: post.author || 'Syn Star Editorial' },
      datePublished: post.createdAt,
      dateModified: post.updatedAt || post.createdAt,
      image: postImgUrl,
      publisher: { '@type': 'Organization', name: 'Syn Star Staffing and Software Solutions Pvt Ltd' }
    };
    const breadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://synstarstaffing.com/' },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: 'https://synstarstaffing.com/blog' },
        { '@type': 'ListItem', position: 3, name: post.title, item: canonical }
      ]
    };
    const faqSchema = (post.faqs && post.faqs.length) ? {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: post.faqs.map(f => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } }))
    } : null;

    const faqHtml = (post.faqs && post.faqs.length)
      ? `<section style="margin-top:40px;padding-top:28px;border-top:1px solid #e2e8f0;"><h2>Frequently Asked Questions</h2>${post.faqs.map(f => `<div style="margin:14px 0;"><h3>${escHtml(f.question)}</h3><p>${escHtml(f.answer)}</p></div>`).join('')}</section>`
      : '';
    const relatedHtml = related.length
      ? `<section style="margin-top:48px;padding-top:28px;border-top:1px solid #e2e8f0;"><h2>Related Posts</h2><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:18px;">${related.map(r => `<a href="/blog/${escHtml(r.slug)}" class="card" style="padding:16px;text-decoration:none;color:inherit;"><h3>${escHtml(r.title)}</h3><p>${escHtml(r.excerpt)}</p></a>`).join('')}</div></section>`
      : '';

    res.send(`<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /><title>${metaTitle}</title><meta name="description" content="${metaDesc}" /><link rel="canonical" href="${canonical}" /><meta property="og:title" content="${metaTitle}" /><meta property="og:description" content="${metaDesc}" /><meta property="og:type" content="article" /><meta property="og:url" content="${canonical}" /><meta property="og:site_name" content="Syn Star Staffing and Software Solutions Pvt Ltd" /><meta property="og:locale" content="en_IN" /><meta property="og:image" content="${postImgUrl}" /><meta property="og:image:alt" content="${postImgAlt}" /><meta property="article:published_time" content="${new Date(post.createdAt).toISOString()}" /><meta name="twitter:card" content="summary_large_image" /><meta name="twitter:title" content="${metaTitle}" /><meta name="twitter:description" content="${metaDesc}" /><meta name="twitter:image" content="${postImgUrl}" /><script type="application/ld+json">${JSON.stringify(articleSchema)}</script><script type="application/ld+json">${JSON.stringify(breadcrumbSchema)}</script>${faqSchema ? `<script type="application/ld+json">${JSON.stringify(faqSchema)}</script>` : ''}<link rel="stylesheet" href="/styles.css" /></head><body>${blogNavHtml}<main class="container" style="max-width:860px;margin:40px auto;padding:0 16px 80px;"><div style="font-size:13px;opacity:0.75;margin-bottom:12px;"><a href="/index.html">Home</a> &gt; <a href="/blog">Blog</a> &gt; ${escHtml(post.title)}</div><span class="section-tag">${escHtml(post.category)}</span><h1 style="margin:10px 0 12px;">${escHtml(post.title)}</h1><div style="font-size:13.5px;opacity:0.75;margin-bottom:24px;">By ${escHtml(post.author)} &bull; ${new Date(post.createdAt).toDateString()}</div>${post.featuredImage ? `<img src="${escHtml(post.featuredImage)}" alt="${escHtml(post.imageAlt || post.title)}" width="860" height="420" loading="lazy" style="width:100%;max-height:420px;object-fit:cover;border-radius:14px;margin-bottom:28px;" />` : ''}<article style="line-height:1.8;font-size:16px;">${sanitizeBlogHtml(post.content)}</article>${faqHtml}<div style="margin-top:36px;padding:24px;border-radius:14px;background:rgba(37,99,235,0.08);border:1px solid rgba(37,99,235,0.25);"><h3>About Syn Star</h3><p>Syn Star Staffing &amp; Software Solutions Pvt Ltd in Chennai delivers <a href="/recruitment-excellence.html">IT &amp; Corporate Recruitment</a>, <a href="/hr-consultancy.html">HR Consultancy</a>, <a href="/3pl-warehouse.html">3PL Warehouse Staffing</a>, and <a href="/software-development.html">Custom Software Development</a>.</p><a href="/contact.html" class="btn-pill" style="margin-top:10px;display:inline-block;">Hire Talent &rarr;</a></div>${relatedHtml}</main>${blogFooterHtml}</body></html>`);
  } catch (err) {
    res.status(500).send('Error loading post');
  }
});

app.listen(PORT, () => console.log(`Syn Star server running on http://localhost:${PORT}`));
