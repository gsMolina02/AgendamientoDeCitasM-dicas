const app = require('./app');
const env = require('./config/env');
const { sequelize } = require('./models');

async function iniciar() {
  await sequelize.authenticate();
  console.log('Conectado a la base de datos');
  if (env.dbSync) await sequelize.sync({ alter: true });
  app.listen(env.port, () => console.log(`API CitasMed en http://localhost:${env.port}/api`));
  if (env.tareasActivas) require('./jobs/tareas').iniciarTareas();
}

iniciar().catch((err) => {
  console.error('No se pudo iniciar el servidor:', err.message);
  process.exit(1);
});
