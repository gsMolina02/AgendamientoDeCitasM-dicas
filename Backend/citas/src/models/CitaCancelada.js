const { DataTypes, fn } = require('sequelize');
const { valoresPermitidos } = require('@citasmed/compartido');
const sequelize = require('../db');

// Detalle de la cancelación de una cita (RF-009, pendiente). Una cita se cancela una sola vez.
const CitaCancelada = sequelize.define(
  'CitaCancelada',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, field: 'cita_cancelada_id' },
    citaId: { type: DataTypes.INTEGER, allowNull: false },
    motivo: { type: DataTypes.STRING(500), allowNull: false },
    canceladaPor: { type: DataTypes.STRING(15), allowNull: false, validate: { isIn: [['paciente', 'medico']] } },
    fechaCancelacion: { type: DataTypes.DATE, allowNull: false, defaultValue: fn('now') },
  },
  {
    tableName: 'cita_cancelada',
    underscored: true,
    indexes: [{ name: 'cita_cancelada_unica', unique: true, fields: ['cita_id'] }],
  }
);

sequelize.agregarCheck('cita_cancelada', 'cita_cancelada_por_valido', valoresPermitidos('cancelada_por', ['paciente', 'medico']));

module.exports = CitaCancelada;
