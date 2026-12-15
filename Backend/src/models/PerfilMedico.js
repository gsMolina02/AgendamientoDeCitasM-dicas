const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

// Datos profesionales del médico (RF-003). El registro y la carga de la licencia se completan en RF-003.
const PerfilMedico = sequelize.define(
  'PerfilMedico',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    usuarioId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    nombreConsultorio: { type: DataTypes.STRING(150), allowNull: false },
    direccionConsultorio: { type: DataTypes.STRING(255), allowNull: false },
    modalidad: { type: DataTypes.ENUM('presencial', 'virtual', 'mixta'), allowNull: false, defaultValue: 'presencial' },
    licenciaArchivo: { type: DataTypes.STRING(255), allowNull: true },
  },
  { tableName: 'perfiles_medicos', underscored: true }
);

module.exports = PerfilMedico;
