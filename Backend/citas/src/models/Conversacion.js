const { DataTypes, fn } = require('sequelize');
const { valoresPermitidos } = require('@citasmed/compartido');
const sequelize = require('../db');

// Conversación de un paciente con el agente (RF-011). pacienteId es una referencia lógica a MS1.
const ConversacionAgenteIA = sequelize.define(
  'ConversacionAgenteIA',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, field: 'conversacion_agente_ia_id' },
    pacienteId: { type: DataTypes.INTEGER, allowNull: false },
    agenteIaId: { type: DataTypes.INTEGER, allowNull: false, field: 'agente_ia_id' },
    citaId: { type: DataTypes.INTEGER, allowNull: true },
    estado: { type: DataTypes.STRING(15), allowNull: false, defaultValue: 'abierta', validate: { isIn: [['abierta', 'cerrada']] } },
    fechaInicio: { type: DataTypes.DATE, allowNull: false, defaultValue: fn('now') },
    fechaFin: { type: DataTypes.DATE, allowNull: true },
  },
  {
    tableName: 'conversacion_agente_ia',
    underscored: true,
    indexes: [{ name: 'conversacion_paciente', fields: ['paciente_id', 'estado'] }],
  }
);

const MensajeAgenteIA = sequelize.define(
  'MensajeAgenteIA',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, field: 'mensaje_agente_ia_id' },
    conversacionId: { type: DataTypes.INTEGER, allowNull: false, field: 'conversacion_agente_ia_id' },
    emisor: { type: DataTypes.STRING(15), allowNull: false, validate: { isIn: [['paciente', 'asistente']] } },
    contenido: { type: DataTypes.TEXT, allowNull: false },
    fechaHora: { type: DataTypes.DATE, allowNull: false, defaultValue: fn('now') },
  },
  {
    tableName: 'mensaje_agente_ia',
    underscored: true,
    indexes: [{ name: 'mensaje_conversacion', fields: ['conversacion_agente_ia_id'] }],
  }
);

sequelize.agregarCheck('conversacion_agente_ia', 'conversacion_estado_valido', valoresPermitidos('estado', ['abierta', 'cerrada']));
sequelize.agregarCheck('mensaje_agente_ia', 'mensaje_emisor_valido', valoresPermitidos('emisor', ['paciente', 'asistente']));

module.exports = { ConversacionAgenteIA, MensajeAgenteIA };
