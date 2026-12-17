const { DataTypes, fn } = require('sequelize');
const sequelize = require('../db');

const TIPOS = ['activacion', 'recuperacion', 'solicitud_medico', 'estado_cuenta', 'confirmacion', 'cancelacion', 'reagendamiento', 'recordatorio'];
const ESTADOS = ['pendiente', 'enviado', 'fallido'];

// Bitácora de cada correo enviado (RF-010). citaId y usuarioId son referencias lógicas a otros servicios.
const Notificacion = sequelize.define(
  'Notificacion',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, field: 'notificacion_id' },
    usuarioId: { type: DataTypes.INTEGER, allowNull: true },
    citaId: { type: DataTypes.INTEGER, allowNull: true },
    tipo: { type: DataTypes.STRING(20), allowNull: false, field: 'tipo_evento', validate: { isIn: [TIPOS] } },
    destinatario: { type: DataTypes.STRING(150), allowNull: false },
    asunto: { type: DataTypes.STRING(200), allowNull: false },
    estado: { type: DataTypes.STRING(15), allowNull: false, defaultValue: 'pendiente', field: 'estado_envio', validate: { isIn: [ESTADOS] } },
    intentos: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 0 },
    error: { type: DataTypes.TEXT, allowNull: true },
    fechaCreacion: { type: DataTypes.DATE, allowNull: false, defaultValue: fn('now') },
    enviadoEn: { type: DataTypes.DATE, allowNull: true, field: 'fecha_envio' },
  },
  {
    tableName: 'notificacion',
    underscored: true,
    indexes: [
      { name: 'notificacion_cita', fields: ['cita_id'] },
      { name: 'notificacion_fecha', fields: ['fecha_creacion'] },
    ],
  }
);

const lista = (valores) => valores.map((v) => `'${v}'`).join(', ');
sequelize.agregarCheck('notificacion', 'notificacion_tipo_valido', `tipo_evento IN (${lista(TIPOS)})`);
sequelize.agregarCheck('notificacion', 'notificacion_estado_valido', `estado_envio IN (${lista(ESTADOS)})`);

Notificacion.TIPOS = TIPOS;
Notificacion.ESTADOS = ESTADOS;

module.exports = Notificacion;
