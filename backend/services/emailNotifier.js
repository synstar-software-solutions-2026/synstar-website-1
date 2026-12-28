const nodemailer = require('nodemailer');
const EmailConfig = require('../models/EmailConfig');

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getTransporter() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

function buildSubject(type, data) {
  const label = data?.name || data?.fullName || data?.companyName || data?.jobTitle || '';
  switch (type) {
    case 'Enquiry':
      return `New Enquiry Received${label ? ' - ' + label : ''}`;
    case 'Job Application':
      return `New Job Application${data?.jobTitle ? ' - ' + data.jobTitle : ''}`;
    case 'Profile':
      return `New Profile Submission${label ? ' - ' + label : ''}`;
    case 'Feedback':
      return `New Feedback Received${label ? ' - ' + label : ''}`;
    case 'Company Registration':
      return `New Company Registration${data?.companyName ? ' - ' + data.companyName : ''}`;
    default:
      return `New ${type} Received`;
  }
}

function buildHtmlBody(type, data) {
  const entries = Object.entries(data || {}).filter(
    ([, v]) => v !== undefined && v !== null && v !== ''
  );

  const rows = entries
    .map(([key, value]) => {
      const formattedKey = key
        .replace(/([A-Z])/g, ' $1')
        .replace(/_/g, ' ')
        .replace(/^./, (s) => s.toUpperCase());
      const displayVal =
        typeof value === 'object' ? JSON.stringify(value) : String(value);
      return `
        <tr>
          <td style="padding:10px 14px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;color:#1e293b;width:34%;">${escapeHtml(formattedKey)}</td>
          <td style="padding:10px 14px;border:1px solid #e2e8f0;color:#334155;">${escapeHtml(displayVal)}</td>
        </tr>
      `;
    })
    .join('');

  return `
    <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#4f46e5,#2563eb);padding:20px 24px;color:#ffffff;">
        <h2 style="margin:0;font-size:20px;">SYN STAR &mdash; ${escapeHtml(type)} Notification</h2>
        <p style="margin:4px 0 0;font-size:13px;opacity:0.9;">A new submission was received on the website.</p>
      </div>
      <div style="padding:20px 24px;">
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          ${rows || '<tr><td style="padding:12px;color:#64748b;">No details provided.</td></tr>'}
        </table>
      </div>
      <div style="padding:12px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
        Sent automatically by Syn Star Staffing Solution Pvt Ltd.
      </div>
    </div>
  `;
}

/**
 * Non-blocking notification helper: sends an email to all active configured receiver emails.
 */
async function sendNotificationToConfiguredEmails(type, data) {
  try {
    const activeConfigs = await EmailConfig.find({ is_active: true }).lean();
    if (!activeConfigs || activeConfigs.length === 0) {
      return { skipped: true, reason: 'No active configured emails' };
    }

    const transporter = getTransporter();
    if (!transporter) {
      console.warn('[EmailNotifier] SMTP not configured (SMTP_HOST/SMTP_USER/SMTP_PASS missing). Skipping email.');
      return { skipped: true, reason: 'SMTP not configured' };
    }

    const recipients = activeConfigs.map((c) => c.email).join(', ');
    const from = process.env.MAIL_FROM || process.env.SMTP_USER;

    await transporter.sendMail({
      from,
      to: recipients,
      subject: buildSubject(type, data),
      html: buildHtmlBody(type, data),
    });

    return { sent: true, count: activeConfigs.length };
  } catch (err) {
    console.error(`[EmailNotifier] Failed to send ${type} notification:`, err.message);
    return { error: err.message };
  }
}

module.exports = { sendNotificationToConfiguredEmails };
