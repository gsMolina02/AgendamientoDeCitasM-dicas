const { DataTypes } = require('sequelize');
const { valoresPermitidos } = require('@citasmed/compartido');
const sequelize = require('../db');

const MODALIDADES = ['presencial', 'virtual', 'mixta'];

// Jornada de un médico para un día de la semana (RF-004). 0 = domingo ... 6 = sábado.
// Los turnos se generan a partir de estas filas (utils/agenda.js). medicoId es una referencia lógica a MS1.
const HorarioLaboral = sequelize.define(
  'HorarioLaboral',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, field: 'horario_id' },
    medicoId: { type: DataTypes.INTEGER, allowNull: false },
    diaSemana: { type: DataTypes.SMALLINT, allowNull: false },
    inicioJornada: { type: DataTypes.TIME, allowNull: false },
    finJornada: { type: DataTypes.TIME, allowNull: false },
    duracionConsulta: { type: DataTypes.SMALLINT, allowNull: false },
    intervaloDescanso: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 0 },
    modalidad: { type: DataTypes.STRING(15), allowNull: false, validate: { isIn: [MODALIDADES] } },
    inicioAlmuerzo: { type: DataTypes.TIME, allowNull: true },
    finAlmuerzo: { type: DataTypes.TIME, allowNull: true },
  },
  {
    tableName: 'horario_laboral',
    underscored: true,
    indexes: [{ name: 'horario_dia_unico', unique: true, fields: ['medico_id', 'dia_semana'] }],
  }
);

sequelize.agregarCheck('horario_laboral', 'horario_dia_valido', 'dia_semana BETWEEN 0 AND 6');
sequelize.agregarCheck('horario_laboral', 'horario_jornada_valida', 'fin_jornada > inicio_jornada');
sequelize.agregarCheck('horario_laboral', 'horario_modalidad_valida', valoresPermitidos('modalidad', MODALIDADES));

// PostgreSQL devuelve las horas como 'HH:MM:SS'; la API trabaja con 'HH:MM'.
const hhmm = (h) => (h ? String(h).slice(0, 5) : null);

// Formato de la API y de utils/agenda.js (el mismo que usa el frontend).
HorarioLaboral.prototype.toPublic = function toPublic() {
  return {
    diaSemana: this.diaSemana,
    horaInicio: hhmm(this.inicioJornada),
    horaFin: hhmm(this.finJornada),
    duracionMin: this.duracionConsulta,
    descansoMin: this.intervaloDescanso,
    almuerzoInicio: hhmm(this.inicioAlmuerzo),
    almuerzoFin: hhmm(this.finAlmuerzo),
    modalidad: this.modalidad,
  };
};

// Formato de la API -> columnas de la tabla.
HorarioLaboral.desdeApi = (medicoId, d) => ({
  medicoId,
  diaSemana: d.diaSemana,
  inicioJornada: d.horaInicio,
  finJornada: d.horaFin,
  duracionConsulta: d.duracionMin,
  intervaloDescanso: d.descansoMin ?? 0,
  modalidad: d.modalidad,
  inicioAlmuerzo: d.almuerzoInicio || null,
  finAlmuerzo: d.almuerzoFin || null,
});

module.exports = HorarioLaboral;
