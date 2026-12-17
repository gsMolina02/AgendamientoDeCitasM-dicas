const { Op } = require('sequelize');
const { sequelize, Persona, Usuario, Rol, Poseer, TokenVerificacion, Paciente, Medico, INCLUIR_USUARIO } = require('../models');
const auth = require('./auth.service');

// Acceso a las cuentas: arma el usuario completo (persona, roles y perfil de médico).

const buscarPorId = (id) => Usuario.findByPk(id, { include: INCLUIR_USUARIO });

const buscarPorCorreo = (correo) => Usuario.findOne({ where: { correo }, include: INCLUIR_USUARIO });

// ¿Ya existe una cuenta con ese correo o una persona con esa cédula?
async function existeCuenta(correo, cedula) {
  const [porCorreo, porCedula] = await Promise.all([Usuario.count({ where: { correo } }), Persona.count({ where: { cedula } })]);
  return porCorreo > 0 || porCedula > 0;
}

// Crea un token de verificación nuevo e invalida los anteriores que no se usaron.
async function nuevoToken(usuarioId, transaction) {
  const { codigo, hash, expira } = auth.generarCodigoActivacion();
  await TokenVerificacion.update({ usado: true }, { where: { usuarioId, usado: false }, transaction });
  await TokenVerificacion.create({ usuarioId, codigoHash: hash, fechaExpiracion: expira }, { transaction });
  return codigo;
}

/**
 * RF-001: crea persona, usuario, rol de paciente y token de activación en una sola transacción.
 * Devuelve el usuario y el código en claro (solo para enviarlo por correo).
 */
async function registrarPaciente({ nombres, fechaNacimiento, direccion, cedula, telefono, correo, password }) {
  const contrasenaHash = await auth.hashPassword(password);
  return sequelize.transaction(async (transaction) => {
    const persona = await Persona.create({ nombresCompletos: nombres, fechaNacimiento, cedula, telefono, direccion }, { transaction });
    const usuario = await Usuario.create({ personaId: persona.id, correo, contrasenaHash, estado: 'pendiente' }, { transaction });
    const rol = await Rol.porNombre('paciente', transaction);
    await Poseer.create({ usuarioId: usuario.id, rolId: rol.id }, { transaction });
    await Paciente.create({ id: usuario.id }, { transaction });
    const codigo = await nuevoToken(usuario.id, transaction);
    usuario.persona = persona;
    return { usuario, codigo };
  });
}

/**
 * RF-003: crea persona, usuario (pendiente), rol de médico y registro profesional en una
 * sola transacción. Queda a la espera de aprobación del administrador (RF-006).
 */
async function registrarMedico({
  nombres,
  fechaNacimiento,
  direccion,
  cedula,
  telefono,
  correo,
  password,
  nombreConsultorio,
  direccionConsultorio,
  modalidadAtencion,
  licenciaProfesional,
}) {
  const contrasenaHash = await auth.hashPassword(password);
  return sequelize.transaction(async (transaction) => {
    const persona = await Persona.create({ nombresCompletos: nombres, fechaNacimiento, cedula, telefono, direccion }, { transaction });
    const usuario = await Usuario.create({ personaId: persona.id, correo, contrasenaHash, estado: 'pendiente' }, { transaction });
    const rol = await Rol.porNombre('medico', transaction);
    await Poseer.create({ usuarioId: usuario.id, rolId: rol.id }, { transaction });
    const medico = await Medico.create(
      {
        id: usuario.id,
        nombreConsultorio,
        direccionConsultorio,
        modalidadAtencion,
        licenciaProfesional,
        estadoSolicitud: 'pendiente',
      },
      { transaction }
    );
    usuario.persona = persona;
    usuario.medico = medico;
    return { usuario, medico };
  });
}

// RF-003 / RF-006: permite a un médico con subsanación solicitada actualizar su licencia y datos.
async function actualizarSolicitudMedico(
  usuario,
  {
    nombres,
    fechaNacimiento,
    direccion,
    telefono,
    password,
    nombreConsultorio,
    direccionConsultorio,
    modalidadAtencion,
    licenciaProfesional,
  }
) {
  const contrasenaHash = await auth.hashPassword(password);
  const licenciaAnterior = usuario.medico.licenciaProfesional;
  await sequelize.transaction(async (transaction) => {
    await usuario.persona.update({ nombresCompletos: nombres, fechaNacimiento, telefono, direccion }, { transaction });
    await usuario.update({ contrasenaHash, estado: 'pendiente' }, { transaction });
    await usuario.medico.update(
      {
        nombreConsultorio,
        direccionConsultorio,
        modalidadAtencion,
        licenciaProfesional,
        estadoSolicitud: 'pendiente',
        fechaRevision: null,
        observacionRevision: null,
        revisadoPor: null,
      },
      { transaction }
    );
  });
  return { licenciaAnterior };
}

// Paciente con cuenta pendiente de verificación, o null.
async function pacientePendiente(correo) {
  const usuario = await buscarPorCorreo(correo);
  return usuario && usuario.estado === 'pendiente' && usuario.rol === 'paciente' ? usuario : null;
}

// Último token sin usar del usuario.
const tokenVigente = (usuarioId) =>
  TokenVerificacion.findOne({ where: { usuarioId, usado: false }, order: [['fechaCreacion', 'DESC']] });

// RF-001 pasos 9-10: marca el token como usado y activa la cuenta.
function activarCuenta(usuario, token) {
  return sequelize.transaction(async (transaction) => {
    await token.update({ usado: true }, { transaction });
    await usuario.update({ estado: 'activa' }, { transaction });
  });
}

// RF-014: marca el token como usado y guarda la nueva contraseña.
async function actualizarContrasena(usuario, token, password) {
  const contrasenaHash = await auth.hashPassword(password);
  return sequelize.transaction(async (transaction) => {
    await token.update({ usado: true }, { transaction });
    await usuario.update({ contrasenaHash }, { transaction });
  });
}

// Usuarios por id para la API interna.
const buscarVarios = (ids) => Usuario.findAll({ where: { id: { [Op.in]: ids } }, include: INCLUIR_USUARIO });

module.exports = {
  buscarPorId,
  buscarPorCorreo,
  buscarVarios,
  existeCuenta,
  nuevoToken,
  registrarPaciente,
  registrarMedico,
  actualizarSolicitudMedico,
  pacientePendiente,
  tokenVigente,
  activarCuenta,
  actualizarContrasena,
};
