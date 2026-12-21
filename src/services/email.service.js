const nodemailer = require('nodemailer');
const env = require('../config/env');
const logger = require('../utils/logger');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  if (env.email.host) {
    transporter = nodemailer.createTransport({
      host: env.email.host,
      port: env.email.port,
      secure: env.email.secure,
      auth: env.email.user ? { user: env.email.user, pass: env.email.pass } : undefined,
    });
  } else {
    // Console/JSON fallback when SMTP_HOST is not configured
    transporter = nodemailer.createTransport({
      jsonTransport: true,
    });
  }

  return transporter;
}

async function sendEmail({ to, subject, text, html }) {
  if (!to) return { sent: false, reason: 'Missing recipient' };

  try {
    const info = await getTransporter().sendMail({
      from: env.email.from,
      to,
      subject,
      text: text || subject,
      html: html || `<p>${text || subject}</p>`,
    });

    const mode = env.email.host ? 'smtp' : 'console_fallback';
    if (mode === 'console_fallback' && !env.isTest) {
      // Outside production the body is printed too, so a reset link can be copied from the console
      logger.info(`[EMAIL MOCK] To: ${to} | Subject: ${subject}${env.isProd ? '' : ` | ${text || ''}`}`);
    }

    return { sent: true, mode, messageId: info.messageId };
  } catch (err) {
    logger.error('Email send error', { to, subject, error: err.message });
    return { sent: false, error: err.message };
  }
}

module.exports = { sendEmail };
