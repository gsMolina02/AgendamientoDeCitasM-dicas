const test = require('node:test');
const assert = require('node:assert');

process.env.JWT_SECRET = 'secreto-de-prueba';
process.env.SERVICIO_TOKEN = 'token-de-prueba';
const { firmarToken, verificarToken, crearAutenticar, permitirRoles, soloServicios } = require('../auth');

// Ejecuta un middleware y devuelve el error que pasó a next() (o undefined).
const ejecutar = (mw, req) => new Promise((resolve) => mw(req, {}, resolve));

test('el JWT lleva el id y el rol del usuario', () => {
  const payload = verificarToken(firmarToken({ id: 7, rol: 'medico' }));
  assert.strictEqual(payload.sub, 7);
  assert.strictEqual(payload.rol, 'medico');
});

test('autenticar rechaza peticiones sin token o con token inválido', async () => {
  const autenticar = crearAutenticar(async () => ({ id: 1, estado: 'activa' }));
  assert.strictEqual((await ejecutar(autenticar, { headers: {} })).status, 401);
  assert.strictEqual((await ejecutar(autenticar, { headers: { authorization: 'Bearer no-es-un-jwt' } })).status, 401);
});

test('autenticar revoca la sesión de una cuenta que ya no está activa (RF-013)', async () => {
  const token = firmarToken({ id: 3, rol: 'paciente' });
  const autenticar = crearAutenticar(async () => ({ id: 3, rol: 'paciente', estado: 'inactiva' }));
  const err = await ejecutar(autenticar, { headers: { authorization: `Bearer ${token}` } });
  assert.strictEqual(err.status, 401);
  assert.match(err.message, /revocada/);
});

test('autenticar deja pasar una cuenta activa y adjunta el usuario', async () => {
  const token = firmarToken({ id: 3, rol: 'paciente' });
  const usuario = { id: 3, rol: 'paciente', estado: 'activa' };
  const req = { headers: { authorization: `Bearer ${token}` } };
  assert.strictEqual(await ejecutar(crearAutenticar(async (id) => (id === 3 ? usuario : null)), req), undefined);
  assert.strictEqual(req.usuario, usuario);
});

test('permitirRoles responde 403 a otros roles', async () => {
  assert.strictEqual((await ejecutar(permitirRoles('admin'), { usuario: { rol: 'medico' } })).status, 403);
  assert.strictEqual(await ejecutar(permitirRoles('admin', 'medico'), { usuario: { rol: 'medico' } }), undefined);
});

test('soloServicios exige el token compartido entre servicios', async () => {
  assert.strictEqual((await ejecutar(soloServicios, { headers: {} })).status, 403);
  assert.strictEqual((await ejecutar(soloServicios, { headers: { 'x-servicio-token': 'otro' } })).status, 403);
  assert.strictEqual(await ejecutar(soloServicios, { headers: { 'x-servicio-token': 'token-de-prueba' } }), undefined);
});
