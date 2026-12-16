const { DataTypes } = require('sequelize');
const sequelize = require('../db');

// Relación N:M entre usuario y rol.
const Poseer = sequelize.define(
  'Poseer',
  {
    usuarioId: { type: DataTypes.INTEGER, primaryKey: true, field: 'usuario_id' },
    rolId: { type: DataTypes.INTEGER, primaryKey: true, field: 'rol_id' },
  },
  { tableName: 'poseer', underscored: true }
);

module.exports = Poseer;
