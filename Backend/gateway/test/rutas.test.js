const test = require('node:test');
const assert = require('node:assert');
const { servicioPara } = require('../src/rutas');

test('cada prefijo público va a su microservicio', () => {
  assert.strictEqual(servicioPara('/api/auth/login'), 'usuarios');
  assert.strictEqual(servicioPara('/api/admin/usuarios/3'), 'usuarios');
  assert.strictEqual(servicioPara('/api/admin/medicos'), 'usuarios');
  assert.strictEqual(servicioPara('/api/medicos/2/disponibilidad?desde=2026-12-20'), 'citas');
  assert.strictEqual(servicioPara('/api/citas'), 'citas');
  assert.strictEqual(servicioPara('/api/citas?estado=agendada'), 'citas');
  assert.strictEqual(servicioPara('/api/agente/mensaje'), 'citas');
  assert.strictEqual(servicioPara('/api/admin/agente'), 'citas');
  assert.strictEqual(servicioPara('/api/reportes/resumen?dias=30'), 'reportes');
  assert.strictEqual(servicioPara('/api/reportes/exportar?formato=pdf'), 'reportes');
  assert.strictEqual(servicioPara('/api/notificaciones?estado=fallido'), 'notificaciones');
});

test('no reenvía rutas internas ni prefijos parecidos', () => {
  assert.strictEqual(servicioPara('/internal/usuarios/1'), null);
  assert.strictEqual(servicioPara('/api/internal/usuarios/1'), null);
  assert.strictEqual(servicioPara('/api/citasx'), null);
  assert.strictEqual(servicioPara('/api/authz/login'), null);
  assert.strictEqual(servicioPara('/'), null);
});
