const { DataTypes } = require('sequelize');
const sequelize = require('../db');

// Datos personales. Una persona tiene una sola cuenta de usuario.
const Persona = sequelize.define(
  'Persona',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, field: 'persona_id' },
    nombresCompletos: { type: DataTypes.STRING(150), allowNull: false },
    fechaNacimiento: { type: DataTypes.DATEONLY, allowNull: false },
    cedula: { type: DataTypes.STRING(10), allowNull: false },
    telefono: { type: DataTypes.STRING(15), allowNull: false },
    direccion: { type: DataTypes.STRING(255), allowNull: false },
  },
  {
    tableName: 'persona',
    underscored: true,
    indexes: [{ name: 'persona_cedula_unica', unique: true, fields: ['cedula'] }],
  }
);

module.exports = Persona;
