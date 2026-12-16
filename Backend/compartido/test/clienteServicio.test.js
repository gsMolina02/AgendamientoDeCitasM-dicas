const test = require('node:test');
const assert = require('node:assert');
const http = require('http');

process.env.SERVICIO_TOKEN = 'token-de-prueba';
const { crearCliente } = require('../clienteServicio');
const { crearUsuariosRemotos } = require('../usuariosRemotos');

// Servidor falso que hace de servicio de Usuarios.
let llamadas;
const servidor = http.createServer((req, res) => {
  llamadas.push({ url: req.url, token: req.headers['x-servicio-token'] });
  const enviar = (estado, cuerpo) => {
    res.writeHead(estado, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(cuerpo));
  };
  if (req.url === '/internal/usuarios/1') return enviar(200, { id: 1, nombres: 'Ana', estado: 'activa' });
  if (req.url.startsWith('/internal/usuarios?ids=')) {
    const ids = new URL(req.url, 'http://x').searchParams.get('ids').split(',').map(Number);
    return enviar(200, ids.map((id) => ({ id, nombres: `Usuario ${id}` })));
  }
  if (req.url === '/internal/error') return enviar(409, { error: 'Conflicto de prueba', detalles: { campo: 'x' } });
  enviar(404, { error: 'Usuario no encontrado' });
});

test.before(() => new Promise((r) => servidor.listen(0, r)));
test.after(() => new Promise((r) => servidor.close(r)));
test.beforeEach(() => {
  llamadas = [];
  process.env.USUARIOS_URL = `http://127.0.0.1:${servidor.address().port}`;
});

test('envía el token entre servicios y convierte errores en HttpError', async () => {
  const llamar = crearCliente('usuarios');
  assert.deepStrictEqual(await llamar('/internal/usuarios/1'), { id: 1, nombres: 'Ana', estado: 'activa' });
  assert.strictEqual(llamadas[0].token, 'token-de-prueba');
  await assert.rejects(llamar('/internal/error'), (err) => err.status === 409 && err.detalles.campo === 'x');
});

test('responde 503 si el otro servicio no está disponible', async () => {
  process.env.USUARIOS_URL = 'http://127.0.0.1:1';
  await assert.rejects(crearCliente('usuarios')('/internal/usuarios/1'), (err) => err.status === 503);
});

test('usuariosRemotos guarda en caché y pide a MS1 solo los que faltan', async () => {
  const remotos = crearUsuariosRemotos();
  assert.strictEqual((await remotos.obtener(1)).nombres, 'Ana');
  assert.strictEqual((await remotos.obtener(1)).nombres, 'Ana');
  assert.strictEqual(llamadas.length, 1, 'la segunda consulta sale de la caché');

  const varios = await remotos.obtenerVarios([1, 2, 3, 2]);
  assert.deepStrictEqual([...varios.keys()].sort(), [1, 2, 3]);
  assert.strictEqual(llamadas[1].url, '/internal/usuarios?ids=2,3');
});

test('usuariosRemotos devuelve null si el usuario no existe', async () => {
  assert.strictEqual(await crearUsuariosRemotos().obtener(99), null);
});
