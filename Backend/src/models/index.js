const sequelize = require('../config/db');
const Usuario = require('./Usuario');
const PerfilMedico = require('./PerfilMedico');
const HorarioMedico = require('./HorarioMedico');
const Cita = require('./Cita');
const ReservaTemporal = require('./ReservaTemporal');
const Notificacion = require('./Notificacion');
const ConfigAgente = require('./ConfigAgente');

// Relaciones
Usuario.hasOne(PerfilMedico, { as: 'perfilMedico', foreignKey: 'usuarioId' });
PerfilMedico.belongsTo(Usuario, { as: 'usuario', foreignKey: 'usuarioId' });

Usuario.hasMany(HorarioMedico, { as: 'horarios', foreignKey: 'medicoId' });
HorarioMedico.belongsTo(Usuario, { as: 'medico', foreignKey: 'medicoId' });

Cita.belongsTo(Usuario, { as: 'paciente', foreignKey: 'pacienteId' });
Cita.belongsTo(Usuario, { as: 'medico', foreignKey: 'medicoId' });
Usuario.hasMany(Cita, { as: 'citasComoPaciente', foreignKey: 'pacienteId' });
Usuario.hasMany(Cita, { as: 'citasComoMedico', foreignKey: 'medicoId' });

ReservaTemporal.belongsTo(Usuario, { as: 'medico', foreignKey: 'medicoId' });
ReservaTemporal.belongsTo(Usuario, { as: 'paciente', foreignKey: 'pacienteId' });

Notificacion.belongsTo(Cita, { as: 'cita', foreignKey: 'citaId' });
Notificacion.belongsTo(Usuario, { as: 'usuario', foreignKey: 'usuarioId' });

module.exports = { sequelize, Usuario, PerfilMedico, HorarioMedico, Cita, ReservaTemporal, Notificacion, ConfigAgente };
