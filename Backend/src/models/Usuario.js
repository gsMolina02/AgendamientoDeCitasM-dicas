const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const ROLES = ['paciente', 'medico', 'admin'];
// pendiente: paciente sin verificar correo / médico sin aprobar (RF-001, RF-003)
// activa: puede iniciar sesión (RF-008)
// inactiva: dada de baja por el administrador (RF-013)
// rechazada: solicitud de médico rechazada (RF-006)
const ESTADOS = ['pendiente', 'activa', 'inactiva', 'rechazada'];

const Usuario = sequelize.define(
  'Usuario',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    nombres: { type: DataTypes.STRING(150), allowNull: false },
    fechaNacimiento: { type: DataTypes.DATEONLY, allowNull: false },
    email: { type: DataTypes.STRING(150), allowNull: false, unique: true },
    direccion: { type: DataTypes.STRING(255), allowNull: false },
    cedula: { type: DataTypes.STRING(10), allowNull: false, unique: true },
    telefono: { type: DataTypes.STRING(15), allowNull: false },
    passwordHash: { type: DataTypes.STRING, allowNull: false },
    rol: { type: DataTypes.ENUM(...ROLES), allowNull: false, defaultValue: 'paciente' },
    estado: { type: DataTypes.ENUM(...ESTADOS), allowNull: false, defaultValue: 'pendiente' },
    // Código de activación por correo (RF-001). Se guarda el hash, nunca el código.
    codigoActivacionHash: { type: DataTypes.STRING, allowNull: true },
    codigoActivacionExpira: { type: DataTypes.DATE, allowNull: true },
  },
  { tableName: 'usuarios', underscored: true }
);

Usuario.prototype.toPublic = function toPublic() {
  const { id, nombres, email, rol, estado, cedula, telefono, direccion, fechaNacimiento } = this;
  return { id, nombres, email, rol, estado, cedula, telefono, direccion, fechaNacimiento };
};

Usuario.ROLES = ROLES;
Usuario.ESTADOS = ESTADOS;

module.exports = Usuario;
