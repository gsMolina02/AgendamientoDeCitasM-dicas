const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

// RF-015: bloqueo preventivo de un turno mientras el paciente completa la reserva (TTL de 5 minutos).
// El índice único (medico_id, inicio) impide que dos pacientes aparten el mismo turno a la vez.
const ReservaTemporal = sequelize.define(
  'ReservaTemporal',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    medicoId: { type: DataTypes.INTEGER, allowNull: false },
    pacienteId: { type: DataTypes.INTEGER, allowNull: false },
    inicio: { type: DataTypes.DATE, allowNull: false },
    expiraEn: { type: DataTypes.DATE, allowNull: false },
  },
  {
    tableName: 'reservas_temporales',
    underscored: true,
    updatedAt: false,
    indexes: [{ name: 'reservas_turno_unico', unique: true, fields: ['medico_id', 'inicio'] }, { fields: ['expira_en'] }],
  }
);

module.exports = ReservaTemporal;
