const test = require('node:test');
const assert = require('node:assert');
const { validarCedula, validarPassword, validarEmail, validarRestablecimiento } = require('../src/utils/validaciones');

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

test('contraseña: 8-16 caracteres con carácter especial', () => {
  assert.strictEqual(validarPassword('Clave#123'), true);
  assert.strictEqual(validarPassword('Clave123'), false); // sin especial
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
