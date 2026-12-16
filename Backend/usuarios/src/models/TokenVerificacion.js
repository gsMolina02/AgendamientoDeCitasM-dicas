const { DataTypes, fn } = require('sequelize');
const sequelize = require('../db');

// Código de activación por correo (RF-001). Se guarda el hash SHA-256, nunca el código.
// También servirá para la recuperación de contraseña (RF-014).
const TokenVerificacion = sequelize.define(
  'TokenVerificacion',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, field: 'token_verificacion_id' },
    usuarioId: { type: DataTypes.INTEGER, allowNull: false },
    codigoHash: { type: DataTypes.STRING(64), allowNull: false },
    fechaExpiracion: { type: DataTypes.DATE, allowNull: false },
    usado: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    fechaCreacion: { type: DataTypes.DATE, allowNull: false, defaultValue: fn('now') },
  },
  {
    tableName: 'token_verificacion',
    underscored: true,
    indexes: [{ name: 'token_verificacion_usuario', fields: ['usuario_id'] }],
  }
);

module.exports = TokenVerificacion;
