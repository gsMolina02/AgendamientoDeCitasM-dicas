const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

// Configuración de la jornada de un médico para un día de la semana (RF-004).
// Los bloques de atención se generan a partir de estas filas (utils/agenda.js).
const HorarioMedico = sequelize.define(
  'HorarioMedico',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    medicoId: { type: DataTypes.INTEGER, allowNull: false },
    diaSemana: { type: DataTypes.SMALLINT, allowNull: false }, // 0 = domingo ... 6 = sábado
    horaInicio: { type: DataTypes.STRING(5), allowNull: false },
    horaFin: { type: DataTypes.STRING(5), allowNull: false },
    duracionMin: { type: DataTypes.SMALLINT, allowNull: false },
    descansoMin: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 0 },
    almuerzoInicio: { type: DataTypes.STRING(5), allowNull: true },
    almuerzoFin: { type: DataTypes.STRING(5), allowNull: true },
    modalidad: { type: DataTypes.ENUM('presencial', 'virtual', 'mixta'), allowNull: false },
  },
  {
    tableName: 'horarios_medicos',
    underscored: true,
    indexes: [{ unique: true, fields: ['medico_id', 'dia_semana'] }],
  }
);

HorarioMedico.prototype.toPublic = function toPublic() {
  const { diaSemana, horaInicio, horaFin, duracionMin, descansoMin, almuerzoInicio, almuerzoFin, modalidad } = this;
  return { diaSemana, horaInicio, horaFin, duracionMin, descansoMin, almuerzoInicio, almuerzoFin, modalidad };
};

module.exports = HorarioMedico;
