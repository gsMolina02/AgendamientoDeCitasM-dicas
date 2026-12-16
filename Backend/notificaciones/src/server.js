// MS3 - Notificaciones
const { requerir, iniciarServicio } = require('@citasmed/compartido');

requerir('databaseUrl', 'jwtSecret', 'servicioToken');

const app = require('./app');
const sequelize = require('./db');
require('./models/Notificacion');

iniciarServicio({
  nombre: 'notificaciones',
  app,
  sequelize,
  puerto: Number(process.env.PUERTO_NOTIFICACIONES || process.env.PORT) || 4003,
}).catch((err) => {
  console.error('[notificaciones] No se pudo iniciar:', err.message);
  process.exit(1);
});
