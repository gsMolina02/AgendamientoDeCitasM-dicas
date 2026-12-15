const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

// Bitácora de notificaciones por correo (RF-010).
const Notificacion = sequelize.define(
  'Notificacion',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    citaId: { type: DataTypes.INTEGER, allowNull: true },
    usuarioId: { type: DataTypes.INTEGER, allowNull: true },
    tipo: {
      type: DataTypes.ENUM('confirmacion', 'cancelacion', 'reagendamiento', 'recordatorio'),
      allowNull: false,
    },
    destinatario: { type: DataTypes.STRING(150), allowNull: false },
    asunto: { type: DataTypes.STRING(200), allowNull: false },
    estado: { type: DataTypes.ENUM('pendiente', 'enviado', 'fallido'), allowNull: false, defaultValue: 'pendiente' },
    intentos: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 0 },
    error: { type: DataTypes.TEXT, allowNull: true },
    enviadoEn: { type: DataTypes.DATE, allowNull: true },
  },
  { tableName: 'notificaciones', underscored: true }
);

module.exports = Notificacion;
