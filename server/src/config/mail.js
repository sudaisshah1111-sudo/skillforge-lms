const nodemailer = require('nodemailer');

let transporter = null;


const getTransporter = () => {
  if (!process.env.SMTP_HOST) return null;
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
  }
  return transporter;
};

exports.sendMail = async ({ to, subject, text, html }) => {
  const t = getTransporter();
  if (!t) {
    
    const link = (String(text).match(/https?:\/\/\S+/) || [''])[0];
    console.log(`[email:dev] to=${to} | ${subject}${link ? ` | ${link}` : ''}`);
    return { mode: 'log' };
  }
  await t.sendMail({
    from: process.env.MAIL_FROM || 'SkillForge <no-reply@skillforge.local>',
    to,
    subject,
    text,
    html,
  });
  return { mode: 'smtp' };
};