const test = require('node:test');
const assert = require('node:assert');
const { instante, partesLocales, sumarDias, rangoFechas, esHora, esFecha, formatoLargo } = require('../tiempo');

test('zona horaria: instante y partes locales son inversos', () => {
  const d = instante('2026-12-15', '08:30');
  assert.strictEqual(d.toISOString(), '2026-12-15T13:30:00.000Z');
  assert.deepStrictEqual(partesLocales(d), { fecha: '2026-12-15', hora: '08:30', diaSemana: 2 });
});

test('aritmética de fechas', () => {
  assert.strictEqual(sumarDias('2026-12-31', 1), '2027-01-01');
  assert.deepStrictEqual(rangoFechas('2026-02-27', '2026-03-01'), ['2026-02-27', '2026-02-28', '2026-03-01']);
});

test('validación de horas y fechas', () => {
  assert.strictEqual(esHora('08:30'), true);
  assert.strictEqual(esHora('24:00'), false);
  assert.strictEqual(esHora('8:30'), false);
  assert.strictEqual(esFecha('2026-02-28'), true);
  assert.strictEqual(esFecha('2026-13-01'), false);
});

test('formato largo en español', () => {
  assert.strictEqual(formatoLargo(instante('2026-12-15', '08:30')), 'martes 15 de diciembre de 2026, 08:30');
});
