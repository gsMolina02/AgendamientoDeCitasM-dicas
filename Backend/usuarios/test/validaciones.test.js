const test = require('node:test');
const assert = require('node:assert');
const {
  validarCedula,
  validarPassword,
  validarEmail,
  validarFecha,
  validarRestablecimiento,
  validarRegistroMedico,
  validarResolucionMedico,
  validarCambioEstadoUsuario,
} = require('../src/utils/validaciones');
const { esPdfValido } = require('../src/middlewares/licencia');
const { crearControlIntentos } = require('../src/utils/intentosLogin');

test('cédula ecuatoriana válida', () => {
  assert.strictEqual(validarCedula('1710034065'), true);
  assert.strictEqual(validarCedula('0926687856'), true);
});

test('cédula inválida', () => {
  assert.strictEqual(validarCedula('1710034066'), false); // dígito verificador
  assert.strictEqual(validarCedula('9910034065'), false); // provincia
  assert.strictEqual(validarCedula('17100340'), false); // longitud
  assert.strictEqual(validarCedula('abcdefghij'), false);
});

test('contraseña: 8-16 caracteres con mayúscula, número y carácter especial (RNF-03)', () => {
  assert.strictEqual(validarPassword('Clave#123'), true);
  assert.strictEqual(validarPassword('Clave123'), false); // sin especial
  assert.strictEqual(validarPassword('clave#123'), false); // sin mayúscula
  assert.strictEqual(validarPassword('Clave#abc'), false); // sin número
  assert.strictEqual(validarPassword('C#1'), false); // muy corta
  assert.strictEqual(validarPassword('Clave#1234567890X'), false); // 17 caracteres
});

test('correo', () => {
  assert.strictEqual(validarEmail('paciente@correo.com'), true);
  assert.strictEqual(validarEmail('paciente@correo'), false);
});

test('recuperación de contraseña: valida correo, código de 6 dígitos y coincidencia (RF-014)', () => {
  assert.deepStrictEqual(
    validarRestablecimiento({
      email: 'paciente@correo.com',
      codigo: '123456',
      password: 'Nueva#2026',
      confirmarPassword: 'Nueva#2026',
    }),
    {}
  );

  const errores = validarRestablecimiento({
    email: 'malo',
    codigo: '12ab',
    password: 'Nueva#2026',
    confirmarPassword: 'Otra#2026',
  });
  assert.ok(errores.email);
  assert.ok(errores.codigo);
  assert.ok(errores.confirmarPassword);
});

test('registro médico: valida datos profesionales y licencia adjunta (RF-003)', () => {
  const base = {
    nombres: 'Dra. Valeria Gómez',
    fechaNacimiento: '1988-04-12',
    email: 'valeria@clinica.ec',
    direccion: 'Av. Amazonas N34-12',
    cedula: '1710034065',
    telefono: '0987654321',
    password: 'Clave#2026',
    confirmarPassword: 'Clave#2026',
    nombreConsultorio: 'Consultorio Meditrópoli',
    direccionConsultorio: 'Av. Mariana de Jesús, Of. 304',
    modalidadAtencion: 'mixta',
  };
  assert.deepStrictEqual(validarRegistroMedico(base, { filename: 'licencia.pdf' }), {});

  const sinLicencia = validarRegistroMedico({ ...base, modalidadAtencion: 'otra', nombreConsultorio: 'A' }, null);
  assert.ok(sinLicencia.licencia);
  assert.ok(sinLicencia.modalidadAtencion);
  assert.ok(sinLicencia.nombreConsultorio);
});

test('licencia médica: valida firma binaria PDF Magic Bytes (RF-003)', () => {
  assert.strictEqual(esPdfValido(Buffer.from('%PDF-1.7\n1 0 obj')), true);
  assert.strictEqual(esPdfValido(Buffer.from('MZ\x90\x00archivo-exe-renombrado')), false);
  assert.strictEqual(esPdfValido(Buffer.from('<?php echo 1; ?>')), false);
  assert.strictEqual(esPdfValido(Buffer.from('PDF')), false);
});

test('control de intentos de login: bloquea 15 min tras 5 fallos y libera al expirar o limpiar (RN-10)', () => {
  const control = crearControlIntentos({ maxIntentos: 5, bloqueoMs: 15 * 60 * 1000 });
  const t0 = 1_000_000;

  for (let i = 1; i <= 4; i += 1) {
    const r = control.registrarFallo('user@correo.com', t0);
    assert.strictEqual(r.bloqueado, false);
    assert.strictEqual(r.intentosRestantes, 5 - i);
  }

  const quinto = control.registrarFallo('user@correo.com', t0);
  assert.strictEqual(quinto.bloqueado, true);
  assert.strictEqual(quinto.minutosRestantes, 15);
  assert.strictEqual(control.estaBloqueado('user@correo.com', t0 + 60_000).bloqueado, true);
  assert.strictEqual(control.estaBloqueado('user@correo.com', t0 + 15 * 60 * 1000).bloqueado, false);

  control.registrarFallo('otro@correo.com', t0);
  control.limpiar('otro@correo.com');
  assert.strictEqual(control.registrarFallo('otro@correo.com', t0).intentosRestantes, 4);
});

test('resolución de solicitud médica: valida decisión y observación obligatoria al subsanar o rechazar (RF-006)', () => {
  assert.deepStrictEqual(validarResolucionMedico({ decision: 'aprobar' }), {});
  assert.deepStrictEqual(validarResolucionMedico({ decision: 'subsanar', observacion: 'El PDF está borroso, por favor reenviar' }), {});
  assert.deepStrictEqual(validarResolucionMedico({ decision: 'rechazar', observacion: 'Licencia inconsistente con registro MSP' }), {});

  assert.ok(validarResolucionMedico({ decision: 'otra' }).decision);
  assert.ok(validarResolucionMedico({ decision: 'subsanar', observacion: 'ok' }).observacion);
  assert.ok(validarResolucionMedico({ decision: 'rechazar', observacion: '' }).observacion);
  assert.ok(validarResolucionMedico({ decision: 'aprobar', observacion: 'x'.repeat(256) }).observacion);
});

test('baja lógica de cuenta: impide auto-baja y exige motivo al desactivar (RF-013)', () => {
  assert.deepStrictEqual(validarCambioEstadoUsuario({ estado: 'inactiva', motivo: 'Incumplimiento reiterado' }), {});
  assert.deepStrictEqual(validarCambioEstadoUsuario({ estado: 'activa' }), {});

  assert.ok(validarCambioEstadoUsuario({ estado: 'inactiva', motivo: 'Motivo válido', esPropia: true }).estado);
  assert.ok(validarCambioEstadoUsuario({ estado: 'inactiva', motivo: 'abc' }).motivo);
  assert.ok(validarCambioEstadoUsuario({ estado: 'inactiva', motivo: 'x'.repeat(256) }).motivo);
  assert.ok(validarCambioEstadoUsuario({ estado: 'pendiente' }).estado);
});

test('fecha de nacimiento: rechaza fechas imposibles, siglos atrás y médicos menores de 22 años', () => {
  const hoy = new Date(2026, 11, 16);
  assert.strictEqual(validarFecha('1995-06-15', { hoy }), true);
  assert.strictEqual(validarFecha('1800-01-01', { hoy }), false);
  assert.strictEqual(validarFecha('2026-02-31', { hoy }), false);
  assert.strictEqual(validarFecha('2026-12-16', { hoy }), false);
  assert.strictEqual(validarFecha('2012-05-10', { edadMinima: 22, hoy }), false);
  assert.strictEqual(validarFecha('1998-05-10', { edadMinima: 22, hoy }), true);
});
