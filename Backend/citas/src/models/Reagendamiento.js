const { DataTypes, fn } = require('sequelize');
const { valoresPermitidos } = require('@citasmed/compartido');
const sequelize = require('../db');

// Historial de reprogramaciones (RF-011). conversacionId vacío = reprogramada desde la interfaz.
const Reagendamiento = sequelize.define(
  'Reagendamiento',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, field: 'reagendamiento_id' },
    citaId: { type: DataTypes.INTEGER, allowNull: false },
    conversacionId: { type: DataTypes.INTEGER, allowNull: true, field: 'conversacion_agente_ia_id' },
    inicioAnterior: { type: DataTypes.DATE, allowNull: false },
    inicioNuevo: { type: DataTypes.DATE, allowNull: false },
    fechaSolicitud: { type: DataTypes.DATE, allowNull: false, defaultValue: fn('now') },
    estado: { type: DataTypes.STRING(15), allowNull: false, defaultValue: 'aplicado', validate: { isIn: [['aplicado', 'rechazado']] } },
    motivo: { type: DataTypes.STRING(255), allowNull: true },
  },
  {
    tableName: 'reagendamiento',
    underscored: true,
    indexes: [{ name: 'reagendamiento_cita', fields: ['cita_id'] }],
  }
);

sequelize.agregarCheck('reagendamiento', 'reagendamiento_estado_valido', valoresPermitidos('estado', ['aplicado', 'rechazado']));

module.exports = Reagendamiento;
