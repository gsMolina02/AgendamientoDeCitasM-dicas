// MS1 - Usuarios
const { requerir, iniciarServicio } = require('@citasmed/compartido');

requerir('databaseUrl', 'jwtSecret', 'servicioToken');

const app = require('./app');
const { sequelize, Rol } = require('./models');

iniciarServicio({
  nombre: 'usuarios',
  app,
  sequelize,
  puerto: Number(process.env.PUERTO_USUARIOS || process.env.PORT) || 4001,
  alIniciar: () => Rol.asegurar(),
}).catch((err) => {
  console.error('[usuarios] No se pudo iniciar:', err.message);
  process.exit(1);
});
