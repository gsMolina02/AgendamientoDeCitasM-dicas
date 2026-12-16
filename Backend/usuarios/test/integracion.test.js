// Prueba de integración de MS1 (Usuarios) con PostgreSQL real y un servicio de Notificaciones simulado.
// Flujo: registro -> verificación con el código que recibe MS3 -> login -> perfil -> rutas internas.
// Requiere PRUEBAS_DATABASE_URL (PostgreSQL local o de CI, nunca Supabase); sin ella se omite.
const test = require('node:test');
const assert = require('node:assert');
const u = require('../../scripts/pruebas/utilidades');

const omitir = u.BASE_PRUEBAS ? false : 'defina PRUEBAS_DATABASE_URL para ejecutar la integración de MS1';

test('MS1 Usuarios - integración', { skip: omitir }, async (t) => {
  u.entornoDePrueba();
  const ms3 = u.ms3Simulado();
  const { servidor: srvMs3, url: urlMs3 } = await u.escuchar(ms3.servidor);
  process.env.NOTIFICACIONES_URL = urlMs3;

  const app = require('../src/app');
  const { sequelize, Usuario, Persona, Poseer, Paciente, TokenVerificacion } = require('../src/models');
  const { sembrarUsuarios } = require('../src/seed');
  await sembrarUsuarios(); // prepara el esquema "usuarios", roles, admin y médico demo
  const { servidor, url } = await u.escuchar(app);
  const api = u.crearHttp(`${url}/api`);
  const interna = u.crearHttp(`${url}/internal`);
  const conToken = { headers: { 'x-servicio-token': process.env.SERVICIO_TOKEN } };

  t.after(async () => {
    await u.cerrar(servidor);
    await u.cerrar(srvMs3);
    await sequelize.close();
  });

  const paciente = u.datosPaciente();
  let idPaciente;
  let token;

  await t.test('rechaza un registro con datos inválidos', async () => {
    const r = await api('POST', '/auth/registro', { body: { ...paciente, cedula: '1234567890', password: 'corta' } });
    assert.strictEqual(r.estado, 400);
    assert.ok(r.datos.detalles.cedula && r.datos.detalles.password);
  });

  await t.test('registra al paciente y pide a MS3 el correo con el código (RF-001)', async () => {
    const r = await api('POST', '/auth/registro', { body: paciente });
    assert.strictEqual(r.estado, 201, JSON.stringify(r.datos));

    const aviso = ms3.recibidos.find((m) => m.ruta === '/internal/correos/activacion' && m.body.email === paciente.email);
    assert.ok(aviso, 'MS3 recibió la solicitud de correo');
    assert.strictEqual(aviso.token, process.env.SERVICIO_TOKEN, 'MS1 se identifica con SERVICIO_TOKEN');
    assert.match(aviso.body.codigo, /^\d{6}$/);
    idPaciente = aviso.body.usuarioId;

    // Persona, usuario, rol, subtipo y token quedaron en sus tablas.
    const usuario = await Usuario.findByPk(idPaciente);
    assert.strictEqual(usuario.estado, 'pendiente');
    assert.strictEqual((await Persona.findByPk(usuario.personaId)).cedula, paciente.cedula);
    assert.strictEqual(await Poseer.count({ where: { usuarioId: idPaciente } }), 1);
    assert.ok(await Paciente.findByPk(idPaciente));
    const tok = await TokenVerificacion.findOne({ where: { usuarioId: idPaciente } });
    assert.notStrictEqual(tok.codigoHash, aviso.body.codigo, 'se guarda el hash, no el código');
  });

  await t.test('no permite registrar el mismo correo o cédula dos veces', async () => {
    const r = await api('POST', '/auth/registro', { body: { ...u.datosPaciente(), cedula: paciente.cedula } });
    assert.strictEqual(r.estado, 409);
  });

  await t.test('no deja iniciar sesión antes de verificar el correo', async () => {
    const r = await api('POST', '/auth/login', { body: { email: paciente.email, password: paciente.password } });
    assert.strictEqual(r.estado, 403);
    assert.strictEqual(r.datos.detalles.estado, 'pendiente');
  });

  await t.test('reenviar código invalida el anterior', async () => {
    const antes = ms3.recibidos.filter((m) => m.body?.email === paciente.email).length;
    const r = await api('POST', '/auth/reenviar-codigo', { body: { email: paciente.email } });
    assert.strictEqual(r.estado, 200);
    const avisos = ms3.recibidos.filter((m) => m.body?.email === paciente.email);
    assert.strictEqual(avisos.length, antes + 1);
    const viejo = avisos.at(-2).body.codigo;
    const nuevo = avisos.at(-1).body.codigo;
    if (viejo !== nuevo) {
      const v = await api('POST', '/auth/verificar', { body: { email: paciente.email, codigo: viejo } });
      assert.strictEqual(v.estado, 400, 'el código anterior ya no sirve');
    }
  });

  await t.test('verifica la cuenta con el código recibido', async () => {
    const malo = await api('POST', '/auth/verificar', { body: { email: paciente.email, codigo: 'abcdef' } });
    assert.strictEqual(malo.estado, 400);

    const codigo = ms3.recibidos.filter((m) => m.body?.email === paciente.email).at(-1).body.codigo;
    const r = await api('POST', '/auth/verificar', { body: { email: paciente.email, codigo } });
    assert.strictEqual(r.estado, 200, JSON.stringify(r.datos));
    assert.strictEqual((await Usuario.findByPk(idPaciente)).estado, 'activa');

    const otraVez = await api('POST', '/auth/verificar', { body: { email: paciente.email, codigo } });
    assert.strictEqual(otraVez.estado, 400, 'la cuenta ya no está pendiente');
  });

  await t.test('inicia sesión y obtiene el perfil con el JWT (RF-008)', async () => {
    const mala = await api('POST', '/auth/login', { body: { email: paciente.email, password: 'Otra#2026' } });
    assert.strictEqual(mala.estado, 401);

    const r = await api('POST', '/auth/login', { body: { email: paciente.email.toUpperCase(), password: paciente.password } });
    assert.strictEqual(r.estado, 200);
    token = r.datos.token;
    assert.strictEqual(r.datos.usuario.rol, 'paciente');
    assert.strictEqual(r.datos.usuario.cedula, paciente.cedula);

    const perfil = await api('GET', '/auth/perfil', { token });
    assert.strictEqual(perfil.estado, 200);
    assert.deepStrictEqual(perfil.datos.usuario, r.datos.usuario);
    assert.strictEqual((await api('GET', '/auth/perfil')).estado, 401);
  });

  await t.test('las rutas internas exigen el token entre servicios', async () => {
    assert.strictEqual((await interna('GET', `/usuarios/${idPaciente}`)).estado, 403);
    assert.strictEqual((await interna('GET', `/usuarios/${idPaciente}`, { headers: { 'x-servicio-token': 'falso' } })).estado, 403);
  });

  await t.test('las rutas internas entregan los datos que necesitan los otros servicios', async () => {
    const uno = await interna('GET', `/usuarios/${idPaciente}`, conToken);
    assert.strictEqual(uno.estado, 200);
    assert.strictEqual(uno.datos.email, paciente.email);
    assert.strictEqual(uno.datos.rol, 'paciente');
    assert.strictEqual(uno.datos.cedula, undefined, 'no comparte la cédula');

    const medicos = await interna('GET', '/medicos?activos=true', conToken);
    assert.strictEqual(medicos.estado, 200);
    const demo = medicos.datos.find((m) => m.email === 'medico@citasmed.local');
    assert.ok(demo, 'incluye al médico demo aprobado');
    assert.strictEqual(demo.perfil.modalidad, 'mixta');

    const varios = await interna('GET', `/usuarios?ids=${idPaciente},${demo.id},999999`, conToken);
    assert.deepStrictEqual(varios.datos.map((x) => x.id).sort((a, b) => a - b), [idPaciente, demo.id].sort((a, b) => a - b));
    assert.strictEqual((await interna('GET', '/usuarios/999999', conToken)).estado, 404);
  });

  await t.test('una cuenta dada de baja pierde la sesión de inmediato (RF-013)', async () => {
    await Usuario.update({ estado: 'inactiva' }, { where: { id: idPaciente } });
    assert.strictEqual((await api('GET', '/auth/perfil', { token })).estado, 401);
    const login = await api('POST', '/auth/login', { body: { email: paciente.email, password: paciente.password } });
    assert.strictEqual(login.estado, 403);
    assert.strictEqual(login.datos.detalles.estado, 'inactiva');
  });
});
