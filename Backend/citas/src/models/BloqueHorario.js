const { DataTypes } = require('sequelize');
const sequelize = require('../db');

// RF-002 / RF-015: bloqueo temporal de un turno mientras el paciente completa la reserva.
// Se borra al confirmar la cita o cuando vence. El índice único reservas_turno_unico impide
// que dos pacientes aparten el mismo turno a la vez. medicoId y pacienteId son referencias lógicas a MS1.
const BloqueHorario = sequelize.define(
  'BloqueHorario',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, field: 'bloque_horario_id' },
    medicoId: { type: DataTypes.INTEGER, allowNull: false },
    pacienteId: { type: DataTypes.INTEGER, allowNull: false },
    inicio: { type: DataTypes.DATE, allowNull: false, field: 'hora_inicio' },
    fin: { type: DataTypes.DATE, allowNull: false, field: 'hora_fin' },
    expiraEn: { type: DataTypes.DATE, allowNull: false, field: 'bloqueado_hasta' },
  },
  {
    tableName: 'bloque_horario',
    underscored: true,
    indexes: [
      { name: 'reservas_turno_unico', unique: true, fields: ['medico_id', 'hora_inicio'] },
      { name: 'bloque_horario_vencimiento', fields: ['bloqueado_hasta'] },
    ],
  }
);

module.exports = BloqueHorario;
