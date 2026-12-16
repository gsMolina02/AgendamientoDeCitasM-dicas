const sequelize = require('../db');
const Persona = require('./Persona');
const Usuario = require('./Usuario');
const Rol = require('./Rol');
const Poseer = require('./Poseer');
const TokenVerificacion = require('./TokenVerificacion');
const { Paciente, Administrador, Medico } = require('./Subtipos');

// Relaciones del esquema "usuarios" (ver bd/agendamientoCitas.sql)
Usuario.belongsTo(Persona, { as: 'persona', foreignKey: 'personaId' });
Persona.hasOne(Usuario, { as: 'usuario', foreignKey: 'personaId' });

Usuario.belongsToMany(Rol, { through: Poseer, as: 'roles', foreignKey: 'usuarioId', otherKey: 'rolId' });
Rol.belongsToMany(Usuario, { through: Poseer, as: 'usuarios', foreignKey: 'rolId', otherKey: 'usuarioId' });

Usuario.hasMany(TokenVerificacion, { as: 'tokens', foreignKey: 'usuarioId', onDelete: 'CASCADE' });
TokenVerificacion.belongsTo(Usuario, { as: 'usuario', foreignKey: 'usuarioId' });

// Subtipos: su llave primaria es también la llave foránea hacia usuario.
for (const [Modelo, alias] of [
  [Paciente, 'paciente'],
  [Administrador, 'administrador'],
  [Medico, 'medico'],
]) {
  Usuario.hasOne(Modelo, { as: alias, foreignKey: 'id', onDelete: 'CASCADE' });
  Modelo.belongsTo(Usuario, { as: 'usuario', foreignKey: 'id' });
}

// Revisión de médicos (RF-006) y bajas (RF-013) las registra un administrador.
Medico.belongsTo(Administrador, { as: 'revisor', foreignKey: 'revisadoPor', onDelete: 'SET NULL' });
// usuario -> administrador -> usuario forma un ciclo: esta llave se crea después del sync.
Usuario.belongsTo(Administrador, { as: 'responsableBaja', foreignKey: 'dadoDeBajaPor', constraints: false });
sequelize.agregarRestriccion(
  'usuario',
  'usuario_dado_de_baja_por_fk',
  'FOREIGN KEY (dado_de_baja_por) REFERENCES usuarios.administrador (administrador_id) ON UPDATE CASCADE ON DELETE SET NULL'
);

// Relaciones que se cargan casi siempre junto con el usuario.
const INCLUIR_USUARIO = [
  { model: Persona, as: 'persona' },
  { model: Rol, as: 'roles', through: { attributes: [] } },
  { model: Medico, as: 'medico' },
];

module.exports = { sequelize, Persona, Usuario, Rol, Poseer, TokenVerificacion, Paciente, Administrador, Medico, INCLUIR_USUARIO };
