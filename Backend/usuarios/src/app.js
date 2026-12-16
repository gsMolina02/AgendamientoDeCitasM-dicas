const { crearApp } = require('@citasmed/compartido');
const { sequelize } = require('./models');
const { publicas, internas } = require('./routes');

module.exports = crearApp({
  nombre: 'usuarios',
  publicas,
  internas,
  salud: () => sequelize.authenticate(),
});
