const { Op } = require('sequelize');
const { Usuario } = require('../models');
const HttpError = require('../utils/httpError');
const v = require('../utils/validaciones');
const auth = require('../services/auth.service');
const { enviarCodigoActivacion } = require('../services/email.service');

const normalizarEmail = (email) => String(email || '').trim().toLowerCase();

// RF-001: Registro de cuenta de paciente con verificación por correo.
async function registrarPaciente(req, res) {
  const { nombres, fechaNacimiento, direccion, cedula, telefono, password, confirmarPassword } = req.body;
  const email = normalizarEmail(req.body.email);

  const errores = {};
  if (!nombres || String(nombres).trim().length < 3) errores.nombres = 'Ingrese sus nombres completos';
  if (!v.validarFecha(fechaNacimiento)) errores.fechaNacimiento = 'Fecha de nacimiento inválida';
  if (!v.validarEmail(email)) errores.email = 'Correo electrónico inválido';
  if (!direccion || String(direccion).trim().length < 5) errores.direccion = 'Ingrese su dirección';
  if (!v.validarCedula(cedula)) errores.cedula = 'El número de cédula ingresado es inválido';
  if (!v.validarTelefono(telefono)) errores.telefono = 'Número de teléfono inválido';
  if (!v.validarPassword(password)) {
    errores.password = 'La contraseña debe tener entre 8 y 16 caracteres e incluir al menos un carácter especial';
  } else if (password !== confirmarPassword) {
    errores.confirmarPassword = 'Las contraseñas no coinciden';
  }
  if (Object.keys(errores).length) throw new HttpError(400, 'Datos inválidos', errores);

  const existente = await Usuario.findOne({ where: { [Op.or]: [{ email }, { cedula }] } });
  if (existente) {
    throw new HttpError(409, 'Ya existe una cuenta registrada con ese correo electrónico o cédula');
  }

  const { codigo, hash, expira } = auth.generarCodigoActivacion();
  const usuario = await Usuario.create({
    nombres: String(nombres).trim(),
    fechaNacimiento,
    email,
    direccion: String(direccion).trim(),
    cedula,
    telefono,
    passwordHash: await auth.hashPassword(password),
    rol: 'paciente',
    estado: 'pendiente',
    codigoActivacionHash: hash,
    codigoActivacionExpira: expira,
  });

  await enviarCodigoActivacion(usuario, codigo);

  res.status(201).json({
    mensaje: `Registro exitoso. Enviamos un código de activación a ${email}. Expira en ${auth.MINUTOS_EXPIRACION_CODIGO} minutos.`,
    email,
  });
}

// RF-001 pasos 9-10: el paciente confirma su cuenta con el código.
async function verificarCuenta(req, res) {
  const email = normalizarEmail(req.body.email);
  const codigo = String(req.body.codigo || '').trim();

  const usuario = await Usuario.findOne({ where: { email, rol: 'paciente', estado: 'pendiente' } });
  if (!usuario) throw new HttpError(400, 'No hay una cuenta pendiente de verificación para ese correo');
  if (!usuario.codigoActivacionExpira || usuario.codigoActivacionExpira < new Date()) {
    throw new HttpError(410, 'El código ha expirado. Solicite un nuevo código de activación');
  }
  if (!auth.codigoCoincide(codigo, usuario.codigoActivacionHash)) {
    throw new HttpError(400, 'El código de activación es incorrecto');
  }

  await usuario.update({ estado: 'activa', codigoActivacionHash: null, codigoActivacionExpira: null });
  res.json({ mensaje: 'Cuenta activada correctamente. Ya puede iniciar sesión.' });
}

// RF-001 excepción paso 9: reenvío del código si expiró.
async function reenviarCodigo(req, res) {
  const email = normalizarEmail(req.body.email);
  const usuario = await Usuario.findOne({ where: { email, rol: 'paciente', estado: 'pendiente' } });

  if (usuario) {
    const { codigo, hash, expira } = auth.generarCodigoActivacion();
    await usuario.update({ codigoActivacionHash: hash, codigoActivacionExpira: expira });
    await enviarCodigoActivacion(usuario, codigo);
  }
  // Respuesta genérica para no revelar qué correos existen.
  res.json({ mensaje: 'Si existe una cuenta pendiente con ese correo, se envió un nuevo código.' });
}

function mensajeEstado(usuario) {
  switch (usuario.estado) {
    case 'pendiente':
      return usuario.rol === 'paciente'
        ? 'Su cuenta aún no ha sido verificada. Revise su correo e ingrese el código de activación.'
        : 'Su cuenta está pendiente de aprobación por el administrador.';
    case 'inactiva':
      return 'Su cuenta ha sido dada de baja. Contacte al administrador.';
    case 'rechazada':
      return 'Su solicitud de registro fue rechazada.';
    default:
      return 'Su cuenta no está activa.';
  }
}

// RF-008: Autenticación e inicio de sesión.
async function login(req, res) {
  const email = normalizarEmail(req.body.email);
  const { password } = req.body;

  const usuario = email ? await Usuario.findOne({ where: { email } }) : null;
  const valido = usuario && password && (await auth.compararPassword(String(password), usuario.passwordHash));
  if (!valido) throw new HttpError(401, 'Correo o contraseña incorrectos');

  if (usuario.estado !== 'activa') {
    throw new HttpError(403, mensajeEstado(usuario), { estado: usuario.estado, rol: usuario.rol });
  }

  res.json({ token: auth.generarToken(usuario), usuario: usuario.toPublic() });
}

async function perfil(req, res) {
  res.json({ usuario: req.usuario.toPublic() });
}

module.exports = { registrarPaciente, verificarCuenta, reenviarCodigo, login, perfil };
