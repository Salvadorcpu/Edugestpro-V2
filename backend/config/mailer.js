// Outgoing email config.
//
// Until SMTP_* env vars are set, `isConfigured` is false and sendMail()
// logs the message to the server console instead of sending it — this
// keeps the reset-password flow fully testable before real credentials
// exist, without ever pretending an email was delivered.

const nodemailer = require('nodemailer');

const isConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

let transporter = null;
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

async function sendMail({ to, subject, text, html }) {
  if (!isConfigured) {
    console.log(`[mailer] SMTP non configuré — email non envoyé.\nÀ: ${to}\nSujet: ${subject}\n\n${text}`);
    return { delivered: false };
  }

  await getTransporter().sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
    html,
  });
  return { delivered: true };
}

module.exports = { isConfigured, sendMail };
