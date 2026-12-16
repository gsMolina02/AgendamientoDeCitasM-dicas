// Prueba de extremo a extremo: gateway + MS1 Usuarios + MS2 Citas + MS3 Notificaciones, todos reales,
// sobre PostgreSQL. Todas las peticiones entran por el gateway, como lo hace el frontend.
// Requiere PRUEBAS_DATABASE_URL (PostgreSQL local o de CI, nunca Supabase); sin ella se omite.
const test = require('node:test');
const assert = require('node:assert');
const u = require('../scripts/pruebas/utilidades');

const omitir = u.BASE_PRUEBAS ? false : 'defina PRUEBAS_DATABASE_URL para ejecutar la prueba de extremo a extremo';

// MS3 sin SMTP imprime los correos en consola: de ahí se toma el código de activación.
const correos = [];
function capturarCorreos() {
  const original = console.log;
  console.log = (...args) => {
    const texto = args.join(' ');
    if (texto.includes('[CORREO DEV]')) correos.push(texto);
    else original(...args);
  };
  return () => (console.log = original);
}
const codigoPara = (email) => {
  const correo = correos.filter((c) => c.includes(`Para: ${email}`)).at(-1);
  return correo?.match(/activación de CitasMed es: (\d{6})/)?.[1];
};

test('Sistema completo por el gateway', { skip: omitir }, async (t) => {
  u.entornoDePrueba();
  const restaurarConsola = capturarCorreos();

  const appUsuarios = require('../usuarios/src/app');
  const appCitas = require('../citas/src/app');
  const appNotificaciones = require('../notificaciones/src/app');
  const { crearGateway } = require('../gateway/src/app');
  const { sembrarUsuarios } = require('../usuarios/src/seed');
  const { sembrarCitas } = require('../citas/src/seed');
  const dbUsuarios = require('../usuarios/src/db');
  const dbCitas = require('../citas/src/db');
  const dbNotificaciones = require('../notificaciones/src/db');
  require('../notificaciones/src/models/Notificacion');
  const { Reagendamiento } = require('../citas/src/models');
  const citasService = require('../citas/src/services/citas.service');

  const { medicoDemoId } = await sembrarUsuarios();
  await sembrarCitas({ medicoDemoId });
  await dbNotificaciones.prepararEsquema();

  const servicios = {};
  for (const [nombre, app] of Object.entries({ usuarios: appUsuarios, citas: appCitas, notificaciones: appNotificaciones })) {
    servicios[nombre] = await u.escuchar(app);
    process.env[`${nombre.toUpperCase()}_URL`] = servicios[nombre].url;
  }
  const gateway = await u.escuchar(crearGateway());
  const api = u.crearHttp(`${gateway.url}/api`);

  t.after(async () => {
    restaurarConsola();
    await u.cerrar(gateway.servidor);
    for (const s of Object.values(servicios)) await u.cerrar(s.servidor);
    await Promise.all([dbUsuarios.close(), dbCitas.close(), dbNotificaciones.close()]);
  });

  // Registra y activa un paciente: MS1 crea la cuenta y MS3 envía el código.
  async function pacienteActivo() {
    const datos = u.datosPaciente();
    assert.strictEqual((await api('POST', '/auth/registro', { body: datos })).estado, 201);
    const codigo = await u.esperarA(() => codigoPara(datos.email));
    assert.strictEqual((await api('POST', '/auth/verificar', { body: { email: datos.email, codigo } })).estado, 200);
    const login = await api('POST', '/auth/login', { body: { email: datos.email, password: datos.password } });
    assert.strictEqual(login.estado, 200);
    return { ...datos, id: login.datos.usuario.id, token: login.datos.token };
  }

  const tokenDe = async (email, password) => (await api('POST', '/auth/login', { body: { email, password } })).datos.token;
  const admin = await tokenDe('admin@citasmed.local', process.env.ADMIN_PASSWORD || 'Admin#2026');
  const medico = await tokenDe('medico@citasmed.local', process.env.MEDICO_DEMO_PASSWORD || 'Medico#2026');
  let paciente;
  let otro;
  let turno;
  let cita;

  await t.test('el gateway informa la salud de los tres servicios', async () => {
    const r = await api('GET', '/health');
    assert.strictEqual(r.estado, 200);
    assert.deepStrictEqual(r.datos.servicios.map((s) => s.estado), ['ok', 'ok', 'ok']);
  });

  await t.test('las rutas internas no se exponen por el gateway', async () => {
    const r = await u.crearHttp(gateway.url)('GET', '/internal/usuarios/1', { headers: { 'x-servicio-token': process.env.SERVICIO_TOKEN } });
    assert.strictEqual(r.estado, 404);
  });

  await t.test('registro y activación: MS1 -> MS3 (RF-001, RF-010)', async () => {
    paciente = await pacienteActivo();
    otro = await pacienteActivo();
    assert.ok(paciente.id && otro.id);
  });

  await t.test('el paciente ve al médico demo y su disponibilidad: MS2 consulta a MS1 (RF-002)', async () => {
    const medicos = await api('GET', '/medicos', { token: paciente.token });
    assert.strictEqual(medicos.estado, 200);
    const demo = medicos.datos.find((m) => m.id === medicoDemoId);
    assert.ok(demo, JSON.stringify(medicos.datos));
    assert.strictEqual(demo.nombres, 'Dra. Andrea Salazar');
    assert.deepStrictEqual(demo.diasAtencion, [1, 2, 3, 4, 5]);

    const disp = await api('GET', `/medicos/${medicoDemoId}/disponibilidad`, { token: paciente.token });
    assert.strictEqual(disp.estado, 200);
    // Turno con más de 48 h de anticipación, para poder reprogramarlo después (antelación mínima 24 h).
    const bloques = disp.datos.dias.flatMap((d) => d.bloques).filter((b) => new Date(b.inicio) - Date.now() > 48 * 3600000);
    assert.ok(bloques.length > 2, 'hay turnos libres');
    turno = bloques[0];
  });

  await t.test('dos pacientes no pueden apartar el mismo turno a la vez (RF-015)', async () => {
    const pedidos = await Promise.all(
      [paciente, otro].map((p) => api('POST', '/citas/reservas', { token: p.token, body: { medicoId: medicoDemoId, inicio: turno.inicio } }))
    );
    const estados = pedidos.map((r) => r.estado).sort();
    assert.deepStrictEqual(estados, [201, 409]);
    // El que ganó la reserva la libera para que el paciente principal siga el flujo.
    const ganador = pedidos[0].estado === 201 ? paciente : otro;
    if (ganador === otro) {
      const id = pedidos[1].datos.id;
      assert.strictEqual((await api('DELETE', `/citas/reservas/${id}`, { token: otro.token })).estado, 204);
    }
  });

  await t.test('reserva temporal y confirmación de la cita (RF-002, RF-015)', async () => {
    const reserva = await api('POST', '/citas/reservas', { token: paciente.token, body: { medicoId: medicoDemoId, inicio: turno.inicio } });
    assert.strictEqual(reserva.estado, 201, JSON.stringify(reserva.datos));

    const r = await api('POST', '/citas', {
      token: paciente.token,
      body: { reservaId: reserva.datos.id, motivo: 'Control general anual', telefonoContacto: '0987654321', modalidad: 'presencial' },
    });
    assert.strictEqual(r.estado, 201, JSON.stringify(r.datos));
    cita = r.datos.cita;
    assert.strictEqual(cita.estado, 'agendada');
    assert.strictEqual(cita.medico.nombres, 'Dra. Andrea Salazar');
    assert.strictEqual(cita.paciente.nombres, paciente.nombres);
    assert.strictEqual(cita.direccion, 'Av. 9 de Octubre 1200, Guayaquil', 'dirección tomada del perfil en MS1');

    const ocupado = await api('POST', '/citas/reservas', { token: otro.token, body: { medicoId: medicoDemoId, inicio: turno.inicio } });
    assert.strictEqual(ocupado.estado, 409);
  });

  await t.test('MS2 avisa a MS3 y quedan los correos de confirmación en la bitácora (RF-010)', async () => {
    const bitacora = await u.esperarA(async () => {
      const r = await api('GET', `/notificaciones?citaId=${cita.id}`, { token: admin });
      const enviados = r.datos?.notificaciones?.filter((n) => n.tipo === 'confirmacion' && n.estado === 'enviado') || [];
      return enviados.length === 2 ? enviados : null;
    });
    assert.deepStrictEqual(bitacora.map((n) => n.destinatario).sort(), [paciente.email, 'medico@citasmed.local'].sort());
    assert.strictEqual((await api('GET', '/notificaciones', { token: paciente.token })).estado, 403);
  });

  await t.test('paciente y médico ven la cita (RF-004)', async () => {
    const mias = await api('GET', '/citas/mias?estado=agendada&desde=hoy', { token: paciente.token });
    assert.ok(mias.datos.some((c) => c.id === cita.id));

    const agenda = await api('GET', `/calendario/agenda?desde=${cita.fecha}&hasta=${cita.fecha}`, { token: medico });
    assert.strictEqual(agenda.estado, 200);
    const bloque = agenda.datos.dias[0].bloques.find((b) => b.hora === cita.hora);
    assert.strictEqual(bloque.estado, 'ocupado');
    assert.strictEqual(bloque.cita.paciente.nombres, paciente.nombres);

    assert.strictEqual((await api('GET', '/calendario', { token: paciente.token })).estado, 403);
  });

  await t.test('el asistente informa su configuración (RF-011)', async () => {
    const r = await api('GET', '/agente', { token: paciente.token });
    assert.strictEqual(r.estado, 200);
    assert.strictEqual(r.datos.activo, true);
    assert.strictEqual(r.datos.horasMinimasAntelacion, 24);
  });

  await t.test('reprogramar deja historial y avisa a MS3 (RF-011)', async () => {
    const disp = await api('GET', `/medicos/${medicoDemoId}/disponibilidad`, { token: paciente.token });
    const destino = disp.datos.dias.flatMap((d) => d.bloques).find((b) => b.inicio !== turno.inicio && new Date(b.inicio) - Date.now() > 48 * 3600000);

    // Es la misma función que ejecuta la herramienta reagendar_cita del agente.
    const movida = await citasService.reagendarCita(paciente.id, cita.id, destino.inicio);
    assert.strictEqual(new Date(movida.inicio).toISOString(), destino.inicio);
    const historial = await Reagendamiento.findAll({ where: { citaId: cita.id } });
    assert.strictEqual(historial.length, 1);
    assert.strictEqual(historial[0].inicioAnterior.toISOString(), new Date(turno.inicio).toISOString());

    await u.esperarA(async () => {
      const r = await api('GET', `/notificaciones?citaId=${cita.id}&tipo=reagendamiento`, { token: admin });
      return r.datos.notificaciones.length === 2;
    });
  });

  await t.test('una cuenta dada de baja pierde el acceso en todos los servicios', async () => {
    const { Usuario } = require('../usuarios/src/models');
    await Usuario.update({ estado: 'inactiva' }, { where: { id: otro.id } });
    assert.strictEqual((await api('GET', '/auth/perfil', { token: otro.token })).estado, 401);
    // MS2 guarda los usuarios en caché 30 s; pasado ese tiempo también rechaza. Se fuerza con un usuario no consultado antes.
    const nuevo = await pacienteActivo();
    await Usuario.update({ estado: 'inactiva' }, { where: { id: nuevo.id } });
    assert.strictEqual((await api('GET', '/citas/mias', { token: nuevo.token })).estado, 401);
  });
});
