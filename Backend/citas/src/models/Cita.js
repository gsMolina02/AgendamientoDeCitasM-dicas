const { DataTypes, fn } = require('sequelize');
const { valoresPermitidos, tiempo } = require('@citasmed/compartido');
const sequelize = require('../db');

const ESTADOS = ['agendada', 'cancelada', 'atendida', 'inasistencia'];
const MODALIDADES = ['presencial', 'virtual'];

// Cita médica. pacienteId y medicoId son referencias lógicas a MS1 (los nombres se piden por HTTP).
const Cita = sequelize.define(
  'Cita',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, field: 'cita_id' },
    pacienteId: { type: DataTypes.INTEGER, allowNull: false },
    medicoId: { type: DataTypes.INTEGER, allowNull: false },
    inicio: { type: DataTypes.DATE, allowNull: false, field: 'fecha_hora_inicio' },
    fin: { type: DataTypes.DATE, allowNull: false, field: 'fecha_hora_fin' },
    motivo: { type: DataTypes.STRING(500), allowNull: false, field: 'motivo_consulta' },
    telefonoContacto: { type: DataTypes.STRING(15), allowNull: false },
    modalidad: { type: DataTypes.STRING(15), allowNull: false, validate: { isIn: [MODALIDADES] } },
    direccion: { type: DataTypes.STRING(255), allowNull: true }, // si es presencial
    enlaceVideollamada: { type: DataTypes.STRING(255), allowNull: true }, // si es virtual
    observaciones: { type: DataTypes.TEXT, allowNull: true }, // RF-005
    estado: { type: DataTypes.STRING(15), allowNull: false, defaultValue: 'agendada', validate: { isIn: [ESTADOS] } },
    fechaCreacion: { type: DataTypes.DATE, allowNull: false, defaultValue: fn('now') },
    // RF-010: recordatorio 24 h antes. Se reinicia cuando la cita se reprograma.
    programadaEn: { type: DataTypes.DATE, allowNull: false, defaultValue: fn('now'), field: 'fecha_programacion' },
    recordatorioEnviado: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  {
    tableName: 'cita',
    underscored: true,
    indexes: [
      // RNF RF-002: bloqueo a nivel de BDD. Dos citas activas nunca pueden ocupar el mismo turno.
      // Las canceladas no cuentan, así el turno vuelve a quedar libre.
      { name: 'citas_turno_unico', unique: true, fields: ['medico_id', 'fecha_hora_inicio'], where: { estado: 'agendada' } },
      { name: 'cita_paciente', fields: ['paciente_id', 'fecha_hora_inicio'] },
    ],
  }
);

sequelize.agregarCheck('cita', 'cita_modalidad_valida', valoresPermitidos('modalidad', MODALIDADES));
sequelize.agregarCheck('cita', 'cita_estado_valido', valoresPermitidos('estado', ESTADOS));
sequelize.agregarCheck('cita', 'cita_horario_valido', 'fecha_hora_fin > fecha_hora_inicio');

/**
 * Formato de la API. `personas` es un Map id -> usuario de MS1 (ver services/personas.js);
 * si falta, la cita se devuelve sin los nombres.
 */
Cita.prototype.toPublic = function toPublic(personas) {
  const { fecha, hora } = tiempo.partesLocales(this.inicio);
  const out = {
    id: this.id,
    fecha,
    hora,
    horaFin: tiempo.partesLocales(this.fin).hora,
    inicio: this.inicio,
    fin: this.fin,
    estado: this.estado,
    modalidad: this.modalidad,
    motivo: this.motivo,
    telefonoContacto: this.telefonoContacto,
    direccion: this.direccion,
    enlaceVideollamada: this.enlaceVideollamada,
    motivoCancelacion: this.cancelacion?.motivo ?? null,
    canceladaPor: this.cancelacion?.canceladaPor ?? null,
    observaciones: this.observaciones,
  };
  const paciente = personas?.get(this.pacienteId);
  const medico = personas?.get(this.medicoId);
  if (paciente) out.paciente = { id: paciente.id, nombres: paciente.nombres, telefono: paciente.telefono };
  if (medico) out.medico = { id: medico.id, nombres: medico.nombres };
  return out;
};

Cita.ESTADOS = ESTADOS;

module.exports = Cita;
