const test = require('node:test');
const assert = require('node:assert');
const { correoCita } = require('../src/templates/correoCita');

const paciente = { id: 5, nombres: 'Luis <b>Pérez</b>', email: 'luis@correo.com' };
const medico = { id: 2, nombres: 'Dra. Andrea Salazar', email: 'medico@citasmed.local' };
const cita = {
  id: 10,
  paciente,
  medico,
  inicio: new Date('2026-12-15T13:30:00.000Z'), // 08:30 en Ecuador
  fin: new Date('2026-12-15T14:00:00.000Z'),
  modalidad: 'presencial',
  direccion: 'Av. 9 de Octubre 1200',
  motivo: 'Control',
};
const extra = { enlacePlataforma: 'http://localhost:5173/citas' };

test('el asunto indica el tipo, la fecha y la hora local', () => {
  const { subject } = correoCita(cita, 'confirmacion', paciente, extra);
  assert.strictEqual(subject, 'Cita confirmada · martes 15 de diciembre, 08:30 | CitasMed');
});

test('escapa el HTML de los datos del usuario', () => {
  const { html } = correoCita(cita, 'confirmacion', paciente, extra);
  assert.ok(html.includes('Luis &lt;b&gt;Pérez&lt;/b&gt;'));
  assert.ok(!html.includes('<b>Pérez</b>'));
});

test('el médico ve el motivo y el paciente no', () => {
  assert.ok(correoCita(cita, 'confirmacion', medico, extra).text.includes('Motivo: Control'));
  assert.ok(!correoCita(cita, 'confirmacion', paciente, extra).text.includes('Motivo: Control'));
});

test('la reprogramación muestra la fecha anterior', () => {
  const { text } = correoCita(cita, 'reagendamiento', paciente, { ...extra, anterior: new Date('2026-12-14T15:00:00.000Z') });
  assert.ok(text.includes('Fecha anterior: Lunes 14 de diciembre de 2026, 10:00'));
});
