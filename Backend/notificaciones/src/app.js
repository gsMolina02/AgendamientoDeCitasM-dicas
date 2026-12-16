const { crearApp } = require('@citasmed/compartido');
const sequelize = require('./db');
const { publicas, internas } = require('./routes');

module.exports = crearApp({
  nombre: 'notificaciones',
  publicas,
  internas,
  salud: () => sequelize.authenticate(),
});
