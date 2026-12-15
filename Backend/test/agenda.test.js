const test = require('node:test');
const assert = require('node:assert');
const { generarBloques, validarConfiguracion } = require('../src/utils/agenda');
const { instante, partesLocales, sumarDias, rangoFechas } = require('../src/utils/tiempo');

const base = {
  diaSemana: 1,
  horaInicio: '08:00',
  horaFin: '12:00',
  duracionMin: 30,
  descansoMin: 0,
  modalidad: 'presencial',
};

test('genera bloques consecutivos', () => {
  const b = generarBloques(base);
  assert.strictEqual(b.length, 8);
  assert.deepStrictEqual(b[0], { inicio: '08:00', fin: '08:30', modalidad: 'presencial' });
  assert.strictEqual(b.at(-1).inicio, '11:30');
});

test('respeta el descanso entre citas', () => {
  const b = generarBloques({ ...base, descansoMin: 10 });
  assert.deepStrictEqual(b.map((x) => x.inicio), ['08:00', '08:40', '09:20', '10:00', '10:40', '11:20']);
});

test('salta el receso de almuerzo', () => {
  const b = generarBloques({ ...base, horaFin: '15:00', almuerzoInicio: '12:00', almuerzoFin: '13:00' });
  const horas = b.map((x) => x.inicio);
  assert.ok(!horas.includes('12:00') && !horas.includes('12:30'));
  assert.ok(horas.includes('11:30') && horas.includes('13:00'));
});

test('un bloque que se cruza con el almuerzo se omite', () => {
  const b = generarBloques({ ...base, duracionMin: 45, horaFin: '14:00', almuerzoInicio: '11:30', almuerzoFin: '12:30' });
  assert.deepStrictEqual(b.map((x) => x.inicio), ['08:00', '08:45', '09:30', '10:15', '12:30', '13:15']);
});

test('rechaza hora de fin menor o igual a la de inicio (RF-004 3.1)', () => {
  const { errores } = validarConfiguracion([{ ...base, horaFin: '08:00' }]);
  assert.ok(errores[1].some((e) => e.includes('hora de fin')));
});

test('rechaza almuerzo fuera de la jornada y días repetidos', () => {
  const { errores } = validarConfiguracion([{ ...base, almuerzoInicio: '13:00', almuerzoFin: '14:00' }, base]);
  assert.ok(errores[1].some((e) => e.includes('almuerzo')));
  assert.ok(errores[1].some((e) => e.includes('repetido')));
});

test('respeta la modalidad del perfil del médico', () => {
  const { errores } = validarConfiguracion([{ ...base, modalidad: 'virtual' }], 'presencial');
  assert.ok(errores[1][0].includes('presencial'));
  assert.deepStrictEqual(validarConfiguracion([base], 'mixta').errores, {});
});

test('zona horaria: instante y partes locales son inversos', () => {
  const d = instante('2026-12-15', '08:30');
  assert.strictEqual(d.toISOString(), '2026-12-15T13:30:00.000Z');
  assert.deepStrictEqual(partesLocales(d), { fecha: '2026-12-15', hora: '08:30', diaSemana: 2 });
});

test('aritmética de fechas', () => {
  assert.strictEqual(sumarDias('2026-12-31', 1), '2027-01-01');
  assert.deepStrictEqual(rangoFechas('2026-02-27', '2026-03-01'), ['2026-02-27', '2026-02-28', '2026-03-01']);
});
