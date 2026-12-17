// Prueba de humo de integración: gateway + 3 microservicios en ejecución + PostgreSQL real (datos de `npm run seed`).
// Uso: API_URL=http://localhost:4000/api node scripts/prueba-humo.js
const API = process.env.API_URL || 'http://localhost:4000/api';
const ADMIN = { email: process.env.ADMIN_EMAIL || 'admin@citasmed.local', password: process.env.ADMIN_PASSWORD || 'Admin#2026' };
const MEDICO = { email: 'medico@citasmed.local', password: process.env.MEDICO_DEMO_PASSWORD || 'Medico#2026' };

async function http(metodo, ruta, { body, token, base = API } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(base + ruta, { method: metodo, headers, body: body && JSON.stringify(body) });
  const datos = await res.json().catch(() => null);
  return { estado: res.status, datos };
}

// Espera a que el gateway y los tres servicios respondan.
async function esperarApi(segundos = 90) {
  for (let i = 0; i < segundos; i++) {
    try {
      if ((await fetch(`${API}/health`)).ok) return;
    } catch (_e) {
      // el gateway todavía no acepta conexiones
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`La API no respondió en ${segundos} s`);
}

const resultados = [];
async function caso(id, descripcion, esperado, ejecutar) {
  const { estado, datos } = await ejecutar();
  resultados.push({ id, descripcion, esperado, obtenido: estado, ok: estado === esperado });
  return datos;
}

async function main() {
  await esperarApi();
  const salud = await caso('H01', 'GET /health (gateway + 4 servicios)', 200, () => http('GET', '/health'));
  await caso('H02', 'Login con contraseña incorrecta', 401, () =>
    http('POST', '/auth/login', { body: { email: ADMIN.email, password: 'Incorrecta#1' } }));
  await caso('H03', 'Perfil sin token', 401, () => http('GET', '/auth/perfil'));
  const admin = await caso('H04', 'Login del administrador', 200, () => http('POST', '/auth/login', { body: ADMIN }));
  await caso('H05', 'Perfil con token de administrador', 200, () => http('GET', '/auth/perfil', { token: admin?.token }));
  await caso('H06', 'Calendario con rol admin (solo médicos)', 403, () => http('GET', '/calendario', { token: admin?.token }));
  const medico = await caso('H07', 'Login del médico demo', 200, () => http('POST', '/auth/login', { body: MEDICO }));
  await caso('H08', 'Calendario con rol médico', 200, () => http('GET', '/calendario', { token: medico?.token }));
  await caso('H09', 'Listado de médicos autenticado', 200, () => http('GET', '/medicos', { token: admin?.token }));
  await caso('H10', 'Bitácora de notificaciones (admin)', 200, () => http('GET', '/notificaciones', { token: admin?.token }));
  await caso('H11', 'Bitácora de notificaciones con rol médico', 403, () => http('GET', '/notificaciones', { token: medico?.token }));
  await caso('H12', 'Las rutas internas no pasan por el gateway', 404, () =>
    http('GET', '/internal/usuarios/1', { base: API.replace(/\/api$/, '') }));
  await caso('H13', 'Reportes de citas (MS4 Python) sin token', 401, () => http('GET', '/reportes/resumen'));
  await caso('H14', 'Reportes de citas (MS4 Python) con rol admin', 200, () =>
    http('GET', '/reportes/resumen?dias=7', { token: admin?.token }));
  await caso('H15', 'Reportes de citas (MS4 Python) con rol médico', 200, () =>
    http('GET', '/reportes/resumen?dias=7', { token: medico?.token }));

  console.table(resultados);
  if (salud?.servicios) console.table(salud.servicios);
  const fallidos = resultados.filter((r) => !r.ok);
  if (fallidos.length) {
    console.error(`${fallidos.length} caso(s) fallaron`);
    process.exit(1);
  }
  console.log(`Prueba de humo correcta: ${resultados.length}/${resultados.length} casos`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
