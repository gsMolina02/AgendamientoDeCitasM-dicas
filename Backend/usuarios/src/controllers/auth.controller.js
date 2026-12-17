const fs = require('fs');
const path = require('path');
const { HttpError, firmarToken } = require('@citasmed/compartido');
const { DIRECTORIO_LICENCIAS } = require('../middlewares/licencia');
const v = require('../utils/validaciones');
const { crearControlIntentos } = require('../utils/intentosLogin');
const auth = require('../services/auth.service');
const cuentas = require('../services/cuentas.service');
const { enviarCodigoActivacion, enviarCodigoRecuperacion } = require('../services/notificaciones.cliente');

const normalizarEmail = (email) => String(email || '').trim().toLowerCase();
const controlIntentos = crearControlIntentos();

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
    errores.password = v.MSG_PASSWORD;
  } else if (password !== confirmarPassword) {
    errores.confirmarPassword = 'Las contraseñas no coinciden';
  }
  if (Object.keys(errores).length) throw new HttpError(400, 'Datos inválidos', errores);

  if (await cuentas.existeCuenta(email, cedula)) {
    throw new HttpError(409, 'Ya existe una cuenta registrada con ese correo electrónico o cédula');
  }

  const { usuario, codigo } = await cuentas.registrarPaciente({
    nombres: String(nombres).trim(),
    fechaNacimiento,
    direccion: String(direccion).trim(),
    cedula,
    telefono,
    correo: email,
    password,
  });

  await enviarCodigoActivacion(usuario, codigo);

  res.status(201).json({
    mensaje: `Registro exitoso. Enviamos un código de activación a ${email}. Expira en ${auth.MINUTOS_EXPIRACION_CODIGO} minutos.`,
    email,
  });
}

const limpiarArchivo = (archivo) => (archivo?.path ? fs.promises.unlink(archivo.path).catch(() => {}) : Promise.resolve());

// RF-003: Auto-registro de médico con licencia profesional adjunta (queda pendiente de aprobación).
async function registrarMedico(req, res) {
  const email = normalizarEmail(req.body.email);
  const datos = { ...req.body, email };

  const errores = v.validarRegistroMedico(datos, req.file);
  if (Object.keys(errores).length) {
    await limpiarArchivo(req.file);
    throw new HttpError(400, 'Revise los datos del registro médico', errores);
  }

  const existente = await cuentas.buscarPorCorreo(email);
  const puedeSubsanar =
    existente &&
    existente.persona?.cedula === datos.cedula &&
    existente.estado === 'pendiente' &&
    existente.medico?.estadoSolicitud === 'pendiente' &&
    Boolean(existente.medico?.fechaRevision);

  if (puedeSubsanar) {
    try {
      const { licenciaAnterior } = await cuentas.actualizarSolicitudMedico(existente, {
        nombres: String(datos.nombres).trim(),
        fechaNacimiento: datos.fechaNacimiento,
        direccion: String(datos.direccion).trim(),
        telefono: datos.telefono,
        password: datos.password,
        nombreConsultorio: String(datos.nombreConsultorio).trim(),
        direccionConsultorio: String(datos.direccionConsultorio).trim(),
        modalidadAtencion: datos.modalidadAtencion,
        licenciaProfesional: req.file.filename,
      });
      if (licenciaAnterior && licenciaAnterior !== req.file.filename) {
        await fs.promises.unlink(path.join(DIRECTORIO_LICENCIAS, path.basename(licenciaAnterior))).catch(() => {});
      }
    } catch (err) {
      await limpiarArchivo(req.file);
      throw err;
    }

    return res.status(200).json({
      mensaje: 'Documentación reenviada correctamente. El administrador revisará nuevamente su solicitud.',
      email,
    });
  }

  if (await cuentas.existeCuenta(email, datos.cedula)) {
    await limpiarArchivo(req.file);
    throw new HttpError(409, 'Ya existe una cuenta registrada con ese correo electrónico o cédula');
  }

  try {
    await cuentas.registrarMedico({
      nombres: String(datos.nombres).trim(),
      fechaNacimiento: datos.fechaNacimiento,
      direccion: String(datos.direccion).trim(),
      cedula: datos.cedula,
      telefono: datos.telefono,
      correo: email,
      password: datos.password,
      nombreConsultorio: String(datos.nombreConsultorio).trim(),
      direccionConsultorio: String(datos.direccionConsultorio).trim(),
      modalidadAtencion: datos.modalidadAtencion,
      licenciaProfesional: req.file.filename,
    });
  } catch (err) {
    await limpiarArchivo(req.file);
    throw err;
  }

  res.status(201).json({
    mensaje: 'Solicitud enviada correctamente. El administrador revisará su licencia profesional antes de habilitar su cuenta.',
    email,
  });
}

// RF-001 pasos 9-10: el paciente confirma su cuenta con el código.
async function verificarCuenta(req, res) {
  const email = normalizarEmail(req.body.email);
  const codigo = String(req.body.codigo || '').trim();

  const usuario = await cuentas.pacientePendiente(email);
  if (!usuario) throw new HttpError(400, 'No hay una cuenta pendiente de verificación para ese correo');

  const token = await cuentas.tokenVigente(usuario.id);
  if (!token || token.fechaExpiracion < new Date()) {
    throw new HttpError(410, 'El código ha expirado. Solicite un nuevo código de activación');
  }
  if (!auth.codigoCoincide(codigo, token.codigoHash)) {
    throw new HttpError(400, 'El código de activación es incorrecto');
  }

  await cuentas.activarCuenta(usuario, token);
  res.json({ mensaje: 'Cuenta activada correctamente. Ya puede iniciar sesión.' });
}

// RF-001 excepción paso 9: reenvío del código si expiró.
async function reenviarCodigo(req, res) {
  const email = normalizarEmail(req.body.email);
  const usuario = await cuentas.pacientePendiente(email);

  if (usuario) {
    const codigo = await cuentas.nuevoToken(usuario.id);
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

// RF-008 / RN-10: Autenticación e inicio de sesión con bloqueo temporal tras 5 intentos fallidos.
async function login(req, res) {
  const email = normalizarEmail(req.body.email);
  const { password } = req.body;

  const bloqueo = controlIntentos.estaBloqueado(email);
  if (bloqueo.bloqueado) {
    throw new HttpError(
      429,
      `Cuenta bloqueada temporalmente por demasiados intentos fallidos. Intente nuevamente en ${bloqueo.minutosRestantes} minuto(s).`
    );
  }

  const usuario = email ? await cuentas.buscarPorCorreo(email) : null;
  const valido = usuario && password && (await auth.compararPassword(String(password), usuario.contrasenaHash));
  if (!valido) {
    const resultado = controlIntentos.registrarFallo(email);
    if (resultado.bloqueado) {
      throw new HttpError(
        429,
        `Superó el máximo de intentos fallidos. El acceso permanecerá bloqueado durante ${resultado.minutosRestantes} minutos.`
      );
    }
    throw new HttpError(401, 'Correo o contraseña incorrectos');
  }

  controlIntentos.limpiar(email);

  if (usuario.estado !== 'activa') {
    throw new HttpError(403, mensajeEstado(usuario), { estado: usuario.estado, rol: usuario.rol });
  }

  res.json({ token: firmarToken(usuario), usuario: usuario.toPublic() });
}

async function perfil(req, res) {
  res.json({ usuario: req.usuario.toPublic() });
}

// RF-014 paso 1: solicita un código temporal de 6 dígitos para recuperar la contraseña.
async function solicitarRecuperacion(req, res) {
  const email = normalizarEmail(req.body.email);
  if (!v.validarEmail(email)) {
    throw new HttpError(400, 'Correo electrónico inválido', { email: 'Ingrese un correo electrónico válido' });
  }

  const usuario = await cuentas.buscarPorCorreo(email);
  if (usuario && usuario.estado === 'activa') {
    const codigo = await cuentas.nuevoToken(usuario.id);
    await enviarCodigoRecuperacion(usuario, codigo);
  }

  // Respuesta genérica para no revelar si el correo existe.
  res.json({
    mensaje: `Si existe una cuenta activa con ese correo, enviamos un código de recuperación válido por ${auth.MINUTOS_EXPIRACION_CODIGO} minutos.`,
  });
}

// RF-014 paso 2: verifica el código y actualiza la contraseña.
async function restablecerContrasena(req, res) {
  const email = normalizarEmail(req.body.email);
  const codigo = String(req.body.codigo || '').trim();
  const { password, confirmarPassword } = req.body;

  const errores = v.validarRestablecimiento({ email, codigo, password, confirmarPassword });
  if (Object.keys(errores).length) throw new HttpError(400, 'Revise los datos ingresados', errores);

  const usuario = await cuentas.buscarPorCorreo(email);
  if (!usuario || usuario.estado !== 'activa') {
    throw new HttpError(400, 'No se pudo validar el código de recuperación para ese correo');
  }

  const token = await cuentas.tokenVigente(usuario.id);
  if (!token || token.fechaExpiracion < new Date()) {
    throw new HttpError(410, 'El código ha expirado. Solicite un nuevo código de recuperación');
  }
  if (!auth.codigoCoincide(codigo, token.codigoHash)) {
    throw new HttpError(400, 'El código de recuperación es incorrecto');
  }

  await cuentas.actualizarContrasena(usuario, token, password);
  res.json({ mensaje: 'Contraseña actualizada correctamente. Ya puede iniciar sesión.' });
}

module.exports = {
  registrarPaciente,
  registrarMedico,
  verificarCuenta,
  reenviarCodigo,
  login,
  perfil,
  solicitarRecuperacion,
  restablecerContrasena,
};
