const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

// Parámetros del agente conversacional (RF-012). Hay una sola fila (id = 1).
const ConfigAgente = sequelize.define(
  'ConfigAgente',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, defaultValue: 1 },
    activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    horasMinimasAntelacion: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 24 },
    opcionesPropuestas: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 3 },
    diasBusqueda: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 14 },
    mensajeBienvenida: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: 'Hola, soy el asistente de CitasMed. ¿Para qué fecha le gustaría mover su cita?',
    },
  },
  { tableName: 'config_agente', underscored: true }
);

// Rangos permitidos (los usa la validación de RF-012).
ConfigAgente.RANGOS = {
  horasMinimasAntelacion: [1, 168],
  opcionesPropuestas: [2, 3],
  diasBusqueda: [1, 60],
};

ConfigAgente.obtener = async () => (await ConfigAgente.findOrCreate({ where: { id: 1 } }))[0];

module.exports = ConfigAgente;
