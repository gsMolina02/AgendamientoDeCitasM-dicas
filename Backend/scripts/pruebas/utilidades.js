// Utilidades para las pruebas de integración y de extremo a extremo (no son pruebas en sí).
const http = require('http');

// URL de la base de pruebas. Nunca Supabase: PostgreSQL local (docker compose --profile pruebas) o el de CI.
const BASE_PRUEBAS = process.env.PRUEBAS_DATABASE_URL;

/**
 * Prepara las variables de entorno antes de cargar cualquier servicio.
 * Se fijan explícitamente para que no se usen los valores de Backend/.env.
 */
function entornoDePrueba(extra = {}) {
  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATABASE_URL: BASE_PRUEBAS,
    DB_SSL: 'false',
    DB_SYNC: 'true',
    JWT_SECRET: 'jwt-solo-para-pruebas',
    SERVICIO_TOKEN: 'servicio-token-solo-para-pruebas',
    TAREAS_ACTIVAS: 'false',
    SMTP_HOST: '',
    TZ_OFFSET: '-05:00',
    ANTHROPIC_API_KEY: '',
    GEMINI_API_KEY: '',
    REPORTES_URL: '',
    ...extra,
  });
}

// Cédula ecuatoriana válida y aleatoria (módulo 10).
function cedulaAleatoria() {
  const provincia = String(1 + Math.floor(Math.random() * 24)).padStart(2, '0');
  const digitos = provincia + Math.floor(Math.random() * 6) + String(Math.floor(Math.random() * 1e6)).padStart(6, '0');
  const suma = [2, 1, 2, 1, 2, 1, 2, 1, 2].reduce((acc, c, i) => {
    const v = Number(digitos[i]) * c;
    return acc + (v > 9 ? v - 9 : v);
  }, 0);
  return digitos + ((10 - (suma % 10)) % 10);
}

const sufijo = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;

function datosPaciente(extra = {}) {
  const id = sufijo();
  return {
    nombres: `Paciente Prueba ${id}`,
    fechaNacimiento: '1995-06-15',
    email: `paciente.${id}@pruebas.citasmed`,
    direccion: 'Av. Siempre Viva 123',
    cedula: cedulaAleatoria(),
    telefono: '0987654321',
    password: 'Clave#2026',
    confirmarPassword: 'Clave#2026',
    ...extra,
  };
}

// Levanta una app Express (o un http.Server) en un puerto libre y devuelve su URL base.
function escuchar(app) {
  return new Promise((resolve) => {
    const servidor = app.listen(0, '127.0.0.1');
    servidor.on('listening', () => resolve({ servidor, url: `http://127.0.0.1:${servidor.address().port}` }));
  });
}

function cerrar(servidor) {
  servidor.closeAllConnections?.();
  return new Promise((resolve) => servidor.close(() => resolve()));
}

// Cliente HTTP mínimo con JSON.
function crearHttp(base) {
  return async (metodo, ruta, { body, token, headers = {} } = {}) => {
    const h = { 'Content-Type': 'application/json', ...headers };
    if (token) h.Authorization = `Bearer ${token}`;
    const res = await fetch(base + ruta, { method: metodo, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const datos = res.status === 204 ? null : await res.json().catch(() => null);
    return { estado: res.status, datos };
  };
}

// Reintenta `fn` hasta que devuelva algo verdadero o se agote el tiempo.
async function esperarA(fn, { ms = 10000, cada = 200 } = {}) {
  const limite = Date.now() + ms;
  for (;;) {
    const r = await fn();
    if (r) return r;
    if (Date.now() > limite) throw new Error('Tiempo de espera agotado');
    await new Promise((res) => setTimeout(res, cada));
  }
}

/**
 * Servicio de Notificaciones simulado: registra lo que recibe por /internal y responde como MS3.
 * Así la prueba de MS1 obtiene el código de activación sin enviar correos.
 */
function ms3Simulado() {
  const recibidos = [];
  const servidor = http.createServer((req, res) => {
    let cuerpo = '';
    req.on('data', (c) => (cuerpo += c));
    req.on('end', () => {
      recibidos.push({ metodo: req.method, ruta: req.url, token: req.headers['x-servicio-token'], body: cuerpo ? JSON.parse(cuerpo) : null });
      res.writeHead(req.url === '/internal/citas' ? 202 : 200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(req.url === '/internal/citas' ? { aceptado: true } : { enviado: true }));
    });
  });
  return { servidor, recibidos };
}

module.exports = { BASE_PRUEBAS, entornoDePrueba, cedulaAleatoria, datosPaciente, escuchar, cerrar, crearHttp, esperarA, ms3Simulado };
