// MS2 - Citas
const { requerir, iniciarServicio } = require('@citasmed/compartido');

requerir('databaseUrl', 'jwtSecret', 'servicioToken');

const env = require('./config');
const app = require('./app');
const { sequelize, AgenteIA } = require('./models');

iniciarServicio({
  nombre: 'citas',
  app,
  sequelize,
  puerto: Number(process.env.PUERTO_CITAS || process.env.PORT) || 4002,
  alIniciar: async () => {
    await AgenteIA.obtener();
    if (env.tareasActivas) require('./jobs/tareas').iniciarTareas();
  },
}).catch((err) => {
  console.error('[citas] No se pudo iniciar:', err.message);
  process.exit(1);
});
