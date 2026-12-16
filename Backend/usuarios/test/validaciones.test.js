const test = require('node:test');
const assert = require('node:assert');
const { validarCedula, validarPassword, validarEmail } = require('../src/utils/validaciones');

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
