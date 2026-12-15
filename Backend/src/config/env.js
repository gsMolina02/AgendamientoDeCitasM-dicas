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
  // Agenda y citas
  minutosReserva: Number(process.env.MINUTOS_RESERVA) || 5, // RF-015: duración del bloqueo preventivo
  margenReservaMin: Number(process.env.MARGEN_RESERVA_MIN) || 30, // no se reservan turnos que empiezan antes de este margen
  tareasActivas: process.env.TAREAS_ACTIVAS !== 'false', // recordatorios y limpieza en segundo plano
  // Agente conversacional (RF-011)
  claudeModel: process.env.CLAUDE_MODEL || 'claude-opus-5-5',
};

if (!env.databaseUrl) throw new Error('Falta DATABASE_URL en el archivo .env');
if (!env.jwtSecret) throw new Error('Falta JWT_SECRET en el archivo .env');

module.exports = env;
