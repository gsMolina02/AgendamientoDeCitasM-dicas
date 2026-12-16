const { crearApp } = require('@citasmed/compartido');
const { sequelize } = require('./models');
const { publicas } = require('./routes');

module.exports = crearApp({
  nombre: 'citas',
  publicas,
  salud: () => sequelize.authenticate(),
});
