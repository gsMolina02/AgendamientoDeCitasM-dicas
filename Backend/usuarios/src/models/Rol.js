const { DataTypes } = require('sequelize');
const sequelize = require('../db');

// Roles del sistema. El nombre es el que viaja en el JWT y usa el frontend.
const ROLES = {
  paciente: 'Paciente que agenda y gestiona sus citas',
  medico: 'Médico que atiende citas en su consultorio',
  admin: 'Administrador del sistema',
};

const Rol = sequelize.define(
  'Rol',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, field: 'rol_id' },
    nombre: { type: DataTypes.STRING(30), allowNull: false },
    descripcion: { type: DataTypes.STRING(255), allowNull: true },
  },
  {
    tableName: 'rol',
    underscored: true,
    indexes: [{ name: 'rol_nombre_unico', unique: true, fields: ['nombre'] }],
  }
);

Rol.ROLES = ROLES;

// Crea los roles que falten. Se ejecuta al arrancar el servicio y en el seed.
Rol.asegurar = async () => {
  for (const [nombre, descripcion] of Object.entries(ROLES)) {
    await Rol.findOrCreate({ where: { nombre }, defaults: { descripcion } });
  }
};

// Busca un rol por nombre (los roles casi no cambian: se guardan en memoria).
const cache = new Map();
Rol.porNombre = async (nombre, transaction) => {
  if (!cache.has(nombre)) {
    const rol = await Rol.findOne({ where: { nombre }, transaction });
    if (!rol) throw new Error(`No existe el rol ${nombre}`);
    cache.set(nombre, rol);
  }
  return cache.get(nombre);
};

module.exports = Rol;
