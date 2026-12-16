const sequelize = require('../db');
const HorarioLaboral = require('./HorarioLaboral');
const BloqueHorario = require('./BloqueHorario');
const Cita = require('./Cita');
const CitaCancelada = require('./CitaCancelada');
const AgenteIA = require('./AgenteIA');
const { ConversacionAgenteIA, MensajeAgenteIA } = require('./Conversacion');
const Reagendamiento = require('./Reagendamiento');

// Relaciones del esquema "citas". No hay relaciones con usuarios: esos datos son de MS1.
Cita.hasOne(CitaCancelada, { as: 'cancelacion', foreignKey: 'citaId', onDelete: 'CASCADE' });
CitaCancelada.belongsTo(Cita, { as: 'cita', foreignKey: 'citaId' });

Cita.hasMany(Reagendamiento, { as: 'reagendamientos', foreignKey: 'citaId', onDelete: 'CASCADE' });
Reagendamiento.belongsTo(Cita, { as: 'cita', foreignKey: 'citaId' });

AgenteIA.hasMany(ConversacionAgenteIA, { as: 'conversaciones', foreignKey: 'agenteIaId', onDelete: 'RESTRICT' });
ConversacionAgenteIA.belongsTo(AgenteIA, { as: 'agente', foreignKey: 'agenteIaId' });

ConversacionAgenteIA.belongsTo(Cita, { as: 'cita', foreignKey: 'citaId', onDelete: 'SET NULL' });

ConversacionAgenteIA.hasMany(MensajeAgenteIA, { as: 'mensajes', foreignKey: 'conversacionId', onDelete: 'CASCADE' });
MensajeAgenteIA.belongsTo(ConversacionAgenteIA, { as: 'conversacion', foreignKey: 'conversacionId' });

ConversacionAgenteIA.hasMany(Reagendamiento, { as: 'reagendamientos', foreignKey: 'conversacionId', onDelete: 'SET NULL' });
Reagendamiento.belongsTo(ConversacionAgenteIA, { as: 'conversacion', foreignKey: 'conversacionId' });

module.exports = {
  sequelize,
  HorarioLaboral,
  BloqueHorario,
  Cita,
  CitaCancelada,
  AgenteIA,
  ConversacionAgenteIA,
  MensajeAgenteIA,
  Reagendamiento,
};
