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

// RF-001 paso 5: entre 8 y 16 caracteres y al menos un carácter especial.
function validarPassword(password) {
  if (typeof password !== 'string') return false;
  if (password.length < 8 || password.length > 16) return false;
  return /[^A-Za-z0-9]/.test(password);
}

function validarEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validarTelefono(telefono) {
  return typeof telefono === 'string' && /^\d{7,10}$/.test(telefono);
}

function validarFecha(fecha) {
  if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const d = new Date(`${fecha}T00:00:00`);
  return !Number.isNaN(d.getTime()) && d < new Date();
}

// RF-014: validación de datos para restablecer contraseña.
function validarRestablecimiento({ email, codigo, password, confirmarPassword } = {}) {
  const errores = {};
  if (!validarEmail(email)) errores.email = 'Correo electrónico inválido';
  if (!/^\d{6}$/.test(String(codigo || '').trim())) errores.codigo = 'Ingrese el código de 6 dígitos';
  if (!validarPassword(password)) {
    errores.password = 'La contraseña debe tener entre 8 y 16 caracteres e incluir al menos un carácter especial';
  } else if (password !== confirmarPassword) {
    errores.confirmarPassword = 'Las contraseñas no coinciden';
  }
  return errores;
}

module.exports = { validarCedula, validarPassword, validarEmail, validarTelefono, validarFecha, validarRestablecimiento };
