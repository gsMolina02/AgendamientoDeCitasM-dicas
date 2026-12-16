const { env } = require('@citasmed/compartido');

// Configuración propia de MS3: el correo saliente (Resend por SMTP).
module.exports = {
  ...env,
  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  mailFrom: process.env.MAIL_FROM || 'CitasMed <no-reply@citasmed.local>',
};
