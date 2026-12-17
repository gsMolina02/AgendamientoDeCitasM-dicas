// Validación de cédula ecuatoriana (algoritmo módulo 10).
function validarCedula(cedula) {
  if (typeof cedula !== 'string' || !/^\d{10}$/.test(cedula)) return false;
  const provincia = Number(cedula.slice(0, 2));
  if (provincia < 1 || (provincia > 24 && provincia !== 30)) return false;
  if (Number(cedula[2]) >= 6) return false;

  const coeficientes = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  const suma = coeficientes.reduce((acc, coef, i) => {
    let valor = Number(cedula[i]) * coef;
    if (valor > 9) valor -= 9;
    return acc + valor;
  }, 0);
  const verificador = (10 - (suma % 10)) % 10;
  return verificador === Number(cedula[9]);
}

const MSG_PASSWORD =
  'La contraseña debe tener entre 8 y 16 caracteres e incluir al menos una mayúscula, un número y un carácter especial';

// RF-001 / RNF-03: entre 8 y 16 caracteres, con al menos una mayúscula, un número y un carácter especial.
function validarPassword(password) {
  if (typeof password !== 'string') return false;
  if (password.length < 8 || password.length > 16) return false;
  return /[A-Z]/.test(password) && /\d/.test(password) && /[^A-Za-z0-9]/.test(password);
}

function validarEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validarTelefono(telefono) {
  return typeof telefono === 'string' && /^\d{7,10}$/.test(telefono);
}

function validarFecha(fecha, { edadMinima = 0, edadMaxima = 120, hoy = new Date() } = {}) {
  if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const d = new Date(anio, mes - 1, dia);
  if (d.getFullYear() !== anio || d.getMonth() !== mes - 1 || d.getDate() !== dia) return false;
  const limiteHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  if (d >= limiteHoy) return false;

  let edad = limiteHoy.getFullYear() - anio;
  const antesDeCumple = limiteHoy.getMonth() < mes - 1 || (limiteHoy.getMonth() === mes - 1 && limiteHoy.getDate() < dia);
  if (antesDeCumple) edad -= 1;
  return edad >= edadMinima && edad <= edadMaxima;
}

// RF-014: validación de datos para restablecer contraseña.
function validarRestablecimiento({ email, codigo, password, confirmarPassword } = {}) {
  const errores = {};
  if (!validarEmail(email)) errores.email = 'Correo electrónico inválido';
  if (!/^\d{6}$/.test(String(codigo || '').trim())) errores.codigo = 'Ingrese el código de 6 dígitos';
  if (!validarPassword(password)) {
    errores.password = MSG_PASSWORD;
  } else if (password !== confirmarPassword) {
    errores.confirmarPassword = 'Las contraseñas no coinciden';
  }
  return errores;
}

const MODALIDADES_MEDICO = ['presencial', 'virtual', 'mixta'];
const DECISIONES_MEDICO = ['aprobar', 'subsanar', 'rechazar'];

// RF-003: validación del auto-registro de médico con licencia adjunta.
function validarRegistroMedico(datos = {}, archivo = null) {
  const errores = {};
  if (!datos.nombres || String(datos.nombres).trim().length < 3) errores.nombres = 'Ingrese sus nombres completos';
  if (!validarFecha(datos.fechaNacimiento, { edadMinima: 22, edadMaxima: 100 })) {
    errores.fechaNacimiento = 'Ingrese una fecha de nacimiento válida (edad mínima de 22 años para médicos)';
  }
  if (!validarEmail(datos.email)) errores.email = 'Correo electrónico inválido';
  if (!datos.direccion || String(datos.direccion).trim().length < 5) errores.direccion = 'Ingrese su dirección';
  if (!validarCedula(datos.cedula)) errores.cedula = 'El número de cédula ingresado es inválido';
  if (!validarTelefono(datos.telefono)) errores.telefono = 'Número de teléfono inválido';
  if (!validarPassword(datos.password)) {
    errores.password = MSG_PASSWORD;
  } else if (datos.password !== datos.confirmarPassword) {
    errores.confirmarPassword = 'Las contraseñas no coinciden';
  }
  if (!datos.nombreConsultorio || String(datos.nombreConsultorio).trim().length < 3) {
    errores.nombreConsultorio = 'Ingrese el nombre de su consultorio';
  }
  if (!datos.direccionConsultorio || String(datos.direccionConsultorio).trim().length < 5) {
    errores.direccionConsultorio = 'Ingrese la dirección del consultorio';
  }
  if (!MODALIDADES_MEDICO.includes(datos.modalidadAtencion)) {
    errores.modalidadAtencion = 'Seleccione una modalidad de atención válida';
  }
  if (!archivo) errores.licencia = 'Adjunte su licencia profesional en formato PDF (máx. 5 MB)';
  return errores;
}

// RF-006: validación de la decisión del administrador sobre una solicitud de médico.
function validarResolucionMedico({ decision, observacion } = {}) {
  const errores = {};
  if (!DECISIONES_MEDICO.includes(decision)) {
    errores.decision = 'Seleccione una decisión válida (aprobar, subsanar o rechazar)';
  }
  const obs = observacion !== undefined && observacion !== null ? String(observacion).trim() : '';
  if (decision === 'subsanar' || decision === 'rechazar') {
    if (obs.length < 5) errores.observacion = 'Indique el motivo u observación para el médico (mínimo 5 caracteres)';
  }
  if (obs.length > 255) errores.observacion = 'La observación no puede superar 255 caracteres';
  return errores;
}

// RF-013: validación del cambio de estado (baja lógica o reactivación) de una cuenta.
function validarCambioEstadoUsuario({ estado, motivo, esPropia = false } = {}) {
  const errores = {};
  if (!['inactiva', 'activa'].includes(estado)) {
    errores.estado = 'Indique si desea desactivar (inactiva) o reactivar (activa) la cuenta';
  }
  if (esPropia && estado === 'inactiva') {
    errores.estado = 'No puede dar de baja su propia cuenta de administrador';
  }
  const texto = motivo !== undefined && motivo !== null ? String(motivo).trim() : '';
  if (estado === 'inactiva' && texto.length < 5) {
    errores.motivo = 'Indique el motivo de la baja lógica (mínimo 5 caracteres)';
  }
  if (texto.length > 255) {
    errores.motivo = 'El motivo no puede superar 255 caracteres';
  }
  return errores;
}

module.exports = {
  MSG_PASSWORD,
  DECISIONES_MEDICO,
  validarCedula,
  validarPassword,
  validarEmail,
  validarTelefono,
  validarFecha,
  validarRestablecimiento,
  validarRegistroMedico,
  validarResolucionMedico,
  validarCambioEstadoUsuario,
};
