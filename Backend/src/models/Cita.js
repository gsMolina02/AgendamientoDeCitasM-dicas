const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');
const { partesLocales } = require('../utils/tiempo');

const ESTADOS = ['agendada', 'cancelada', 'atendida', 'inasistencia'];

const Cita = sequelize.define(
  'Cita',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    pacienteId: { type: DataTypes.INTEGER, allowNull: false },
    medicoId: { type: DataTypes.INTEGER, allowNull: false },
    inicio: { type: DataTypes.DATE, allowNull: false },
    fin: { type: DataTypes.DATE, allowNull: false },
    motivo: { type: DataTypes.TEXT, allowNull: false },
    telefonoContacto: { type: DataTypes.STRING(15), allowNull: false },
    modalidad: { type: DataTypes.ENUM('presencial', 'virtual'), allowNull: false },
    direccion: { type: DataTypes.STRING(255), allowNull: true }, // si es presencial
    enlaceVideollamada: { type: DataTypes.STRING(255), allowNull: true }, // si es virtual
    estado: { type: DataTypes.ENUM(...ESTADOS), allowNull: false, defaultValue: 'agendada' },
    // RF-009 (cancelación) y RF-005 (asistencia)
    motivoCancelacion: { type: DataTypes.TEXT, allowNull: true },
    canceladaPor: { type: DataTypes.ENUM('paciente', 'medico'), allowNull: true },
    observaciones: { type: DataTypes.TEXT, allowNull: true },
    // RF-010: recordatorio 24 h antes
    programadaEn: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    recordatorioEnviado: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  {
    tableName: 'citas',
    underscored: true,
    indexes: [
      // RNF RF-002: bloqueo a nivel de BDD. Dos citas activas nunca pueden ocupar el mismo turno.
      // Las canceladas no cuentan, así el turno vuelve a quedar libre.
      { name: 'citas_turno_unico', unique: true, fields: ['medico_id', 'inicio'], where: { estado: 'agendada' } },
      { fields: ['paciente_id', 'inicio'] },
    ],
  }
);

Cita.prototype.toPublic = function toPublic() {
  const { fecha, hora } = partesLocales(this.inicio);
  const out = {
    id: this.id,
    fecha,
    hora,
    horaFin: partesLocales(this.fin).hora,
    inicio: this.inicio,
    fin: this.fin,
    estado: this.estado,
    modalidad: this.modalidad,
    motivo: this.motivo,
    telefonoContacto: this.telefonoContacto,
    direccion: this.direccion,
    enlaceVideollamada: this.enlaceVideollamada,
    motivoCancelacion: this.motivoCancelacion,
    observaciones: this.observaciones,
  };
  if (this.paciente) out.paciente = { id: this.paciente.id, nombres: this.paciente.nombres, telefono: this.paciente.telefono };
  if (this.medico) out.medico = { id: this.medico.id, nombres: this.medico.nombres };
  return out;
};

Cita.ESTADOS = ESTADOS;

module.exports = Cita;
