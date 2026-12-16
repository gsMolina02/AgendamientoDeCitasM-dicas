const { DataTypes, literal } = require('sequelize');
const sequelize = require('../db');

// pendiente: paciente sin verificar el correo / médico sin aprobar (RF-001, RF-003)
// activa: puede iniciar sesión (RF-008)
// inactiva: dada de baja por el administrador (RF-013)
// rechazada: solicitud de médico rechazada (RF-006)
const ESTADOS = ['pendiente', 'activa', 'inactiva', 'rechazada'];

// Si una cuenta tuviera varios roles, el JWT lleva el de mayor privilegio.
const PRIORIDAD_ROLES = ['admin', 'medico', 'paciente'];

// Cuenta de acceso. Los datos personales están en persona y los roles en poseer.
const Usuario = sequelize.define(
  'Usuario',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, field: 'usuario_id' },
    personaId: { type: DataTypes.INTEGER, allowNull: false },
    correo: { type: DataTypes.STRING(150), allowNull: false },
    contrasenaHash: { type: DataTypes.STRING(100), allowNull: false },
    estado: { type: DataTypes.STRING(15), allowNull: false, defaultValue: 'pendiente', validate: { isIn: [ESTADOS] } },
    fechaRegistro: { type: DataTypes.DATEONLY, allowNull: false, defaultValue: literal('CURRENT_DATE') },
    fotoPerfil: { type: DataTypes.STRING(255), allowNull: true },
    // RF-013: baja de la cuenta por el administrador
    motivoBaja: { type: DataTypes.STRING(255), allowNull: true },
    fechaBaja: { type: DataTypes.DATEONLY, allowNull: true },
    dadoDeBajaPor: { type: DataTypes.INTEGER, allowNull: true },

    // Valores calculados a partir de las relaciones (no son columnas).
    rol: {
      type: DataTypes.VIRTUAL,
      get() {
        const nombres = (this.roles || []).map((r) => r.nombre);
        return PRIORIDAD_ROLES.find((r) => nombres.includes(r)) || null;
      },
    },
    nombres: {
      type: DataTypes.VIRTUAL,
      get() {
        return this.persona?.nombresCompletos ?? null;
      },
    },
  },
  {
    tableName: 'usuario',
    underscored: true,
    indexes: [
      { name: 'usuario_correo_unico', unique: true, fields: ['correo'] },
      { name: 'usuario_persona_unica', unique: true, fields: ['persona_id'] },
    ],
  }
);

sequelize.agregarCheck('usuario', 'usuario_estado_valido', `estado IN (${ESTADOS.map((e) => `'${e}'`).join(', ')})`);

// Datos que recibe el frontend (mismo formato que antes de separar persona, usuario y rol).
Usuario.prototype.toPublic = function toPublic() {
  const p = this.persona || {};
  return {
    id: this.id,
    nombres: p.nombresCompletos,
    email: this.correo,
    rol: this.rol,
    estado: this.estado,
    cedula: p.cedula,
    telefono: p.telefono,
    direccion: p.direccion,
    fechaNacimiento: p.fechaNacimiento,
  };
};

// Datos que se comparten con los otros microservicios (sin cédula, dirección ni contraseña).
Usuario.prototype.toInterno = function toInterno() {
  const out = {
    id: this.id,
    nombres: this.persona?.nombresCompletos ?? null,
    email: this.correo,
    telefono: this.persona?.telefono ?? null,
    rol: this.rol,
    estado: this.estado,
  };
  if (this.medico) {
    out.perfil = {
      nombreConsultorio: this.medico.nombreConsultorio,
      direccionConsultorio: this.medico.direccionConsultorio,
      modalidad: this.medico.modalidadAtencion,
      estadoSolicitud: this.medico.estadoSolicitud,
    };
  }
  return out;
};

Usuario.ESTADOS = ESTADOS;

module.exports = Usuario;
