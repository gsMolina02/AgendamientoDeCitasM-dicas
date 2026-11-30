require('dotenv').config();

const env = {
  port: Number(process.env.PORT) || 4000,
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL,
  dbSync: process.env.DB_SYNC === 'true',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  mailFrom: process.env.MAIL_FROM || 'CitasMed <no-reply@citasmed.local>',
};

if (!env.databaseUrl) throw new Error('Falta DATABASE_URL en el archivo .env');
if (!env.jwtSecret) throw new Error('Falta JWT_SECRET en el archivo .env');

module.exports = env;
