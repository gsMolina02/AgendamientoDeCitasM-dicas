const test = require('node:test');
const assert = require('node:assert');
const { tiempo } = require('@citasmed/compartido');
const { generarBloques, validarConfiguracion, modalidadPermitida, haySolapamiento, validarCancelacion, validarAsistencia } = require('../src/utils/agenda');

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

test('modalidad del bloque frente a la pedida por el paciente', () => {
  assert.strictEqual(modalidadPermitida('mixta', 'virtual'), true);
  assert.strictEqual(modalidadPermitida('presencial', 'presencial'), true);
  assert.strictEqual(modalidadPermitida('presencial', 'virtual'), false);
});

test('detección de solapamiento de horarios del mismo paciente', () => {
  const a1 = new Date('2026-12-18T13:00:00Z');
  const a2 = new Date('2026-12-18T13:30:00Z');
  assert.strictEqual(haySolapamiento(a1, a2, a1, a2), true);
  assert.strictEqual(haySolapamiento(a1, a2, new Date('2026-12-18T13:15:00Z'), new Date('2026-12-18T13:45:00Z')), true);
  assert.strictEqual(haySolapamiento(a1, a2, a2, new Date('2026-12-18T14:00:00Z')), false); // contiguas sí se permiten
  assert.strictEqual(haySolapamiento(a1, a2, new Date('2026-12-18T15:00:00Z'), new Date('2026-12-18T15:30:00Z')), false);
});

test('cancelación de cita: acepta motivo válido respetando antelación mínima (RF-009 / RN-07)', () => {
  const ahora = new Date('2026-12-16T10:00:00Z');
  const cita = { estado: 'agendada', inicio: new Date('2026-12-17T14:00:00Z') };
  assert.strictEqual(validarCancelacion(cita, 'No podré asistir por trabajo', ahora, { horasMinimasAntelacion: 24 }), null);
});

test('cancelación de cita: rechaza motivo inválido, cita cerrada, pasada o dentro de antelación mínima (RF-009 / RN-07)', () => {
  const ahora = new Date('2026-12-16T10:00:00Z');
  const futura = { estado: 'agendada', inicio: new Date('2026-12-17T14:00:00Z') };
  assert.strictEqual(validarCancelacion(futura, 'hola', ahora).campo, 'motivo');
  assert.strictEqual(validarCancelacion(futura, 'x'.repeat(501), ahora).campo, 'motivo');

  const atendida = { estado: 'atendida', inicio: new Date('2026-12-17T14:00:00Z') };
  assert.ok(validarCancelacion(atendida, 'Motivo válido', ahora).mensaje.includes('agendadas'));

  const pasada = { estado: 'agendada', inicio: new Date('2026-12-16T09:00:00Z') };
  assert.ok(validarCancelacion(pasada, 'Motivo válido', ahora).mensaje.includes('inició'));

  const muyProxima = { estado: 'agendada', inicio: new Date('2026-12-16T12:00:00Z') };
  assert.ok(
    validarCancelacion(muyProxima, 'Motivo válido', ahora, { horasMinimasAntelacion: 24, rol: 'paciente' }).mensaje.includes('24 horas')
  );
  assert.strictEqual(validarCancelacion(muyProxima, 'Emergencia médica', ahora, { horasMinimasAntelacion: 24, rol: 'medico' }), null);
});

test('asistencia: permite marcar atendida o inasistencia solo cuando la cita de hoy ya inició (RF-005 / RN-09)', () => {
  const citaHoy = { estado: 'agendada', inicio: tiempo.instante('2026-12-16', '09:00') };
  const despuesInicio = tiempo.instante('2026-12-16', '09:15');
  assert.strictEqual(validarAsistencia(citaHoy, { estado: 'atendida', observaciones: 'Control normal' }, despuesInicio), null);
  assert.strictEqual(validarAsistencia(citaHoy, { estado: 'inasistencia' }, despuesInicio), null);
});

test('asistencia: rechaza estado inválido, observaciones largas, cita cerrada, otro día o aún no iniciada (RF-005 / RN-09)', () => {
  const citaHoy = { estado: 'agendada', inicio: tiempo.instante('2026-12-16', '09:00') };
  const despuesInicio = tiempo.instante('2026-12-16', '09:15');
  const antesInicio = tiempo.instante('2026-12-16', '08:30');

  assert.strictEqual(validarAsistencia(citaHoy, { estado: 'cancelada' }, despuesInicio).campo, 'estado');
  assert.strictEqual(validarAsistencia(citaHoy, { estado: 'atendida', observaciones: 'x'.repeat(1001) }, despuesInicio).campo, 'observaciones');

  const atendida = { estado: 'atendida', inicio: tiempo.instante('2026-12-16', '09:00') };
  assert.ok(validarAsistencia(atendida, { estado: 'inasistencia' }, despuesInicio).mensaje.includes('agendadas'));

  const otroDia = { estado: 'agendada', inicio: tiempo.instante('2026-12-17', '09:00') };
  assert.ok(validarAsistencia(otroDia, { estado: 'atendida' }, despuesInicio).mensaje.includes('hoy'));

  assert.ok(validarAsistencia(citaHoy, { estado: 'atendida' }, antesInicio).mensaje.includes('iniciada'));
});
