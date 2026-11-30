const sequelize = require('../config/db');
const Usuario = require('./Usuario');

// Aquí se registrarán los demás modelos (Medico, Horario, Cita, etc.) y sus relaciones.

module.exports = { sequelize, Usuario };
