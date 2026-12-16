const { DataTypes } = require('sequelize');
const sequelize = require('../db');

// Subtipos de usuario. Comparten la llave primaria con usuario (paciente_id = usuario_id),
// así los otros servicios guardan directamente el id que viene en el JWT.

const Paciente = sequelize.define(
  'Paciente',
  { id: { type: DataTypes.INTEGER, primaryKey: true, field: 'paciente_id' } },
  { tableName: 'paciente', underscored: true }
);

const Administrador = sequelize.define(
  'Administrador',
  { id: { type: DataTypes.INTEGER, primaryKey: true, field: 'administrador_id' } },
  { tableName: 'administrador', underscored: true }
);

const MODALIDADES = ['presencial', 'virtual', 'mixta'];
const SOLICITUDES = ['pendiente', 'aprobada', 'rechazada'];

// Perfil profesional del médico (RF-003) y revisión de su solicitud por el administrador (RF-006).
const Medico = sequelize.define(
  'Medico',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, field: 'medico_id' },
    nombreConsultorio: { type: DataTypes.STRING(150), allowNull: false },
    direccionConsultorio: { type: DataTypes.STRING(255), allowNull: false },
    modalidadAtencion: { type: DataTypes.STRING(15), allowNull: false, defaultValue: 'presencial', validate: { isIn: [MODALIDADES] } },
    licenciaProfesional: { type: DataTypes.STRING(255), allowNull: true }, // ruta del archivo de la licencia (RF-003)
    estadoSolicitud: { type: DataTypes.STRING(15), allowNull: false, defaultValue: 'pendiente', validate: { isIn: [SOLICITUDES] } },
    fechaRevision: { type: DataTypes.DATE, allowNull: true },
    observacionRevision: { type: DataTypes.STRING(255), allowNull: true },
    revisadoPor: { type: DataTypes.INTEGER, allowNull: true },
  },
  { tableName: 'medico', underscored: true }
);

sequelize.agregarCheck('medico', 'medico_modalidad_valida', `modalidad_atencion IN ('presencial', 'virtual', 'mixta')`);
sequelize.agregarCheck('medico', 'medico_solicitud_valida', `estado_solicitud IN ('pendiente', 'aprobada', 'rechazada')`);

Medico.MODALIDADES = MODALIDADES;
Medico.SOLICITUDES = SOLICITUDES;

module.exports = { Paciente, Administrador, Medico };
