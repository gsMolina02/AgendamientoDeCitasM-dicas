const express = require('express');
const cors = require('cors');
const { createProxyMiddleware } = require('http-proxy-middleware');
const { env } = require('@citasmed/compartido');
const { RUTAS, servicioPara } = require('./rutas');

const SERVICIOS_PROXY = ['usuarios', 'citas', 'notificaciones', 'reportes'];
const SERVICIOS_BASE = ['usuarios', 'citas', 'notificaciones'];

// Estado de cada microservicio (GET /health de cada uno).
async function salud() {
  const activos = process.env.REPORTES_URL ? [...SERVICIOS_BASE, 'reportes'] : SERVICIOS_BASE;
  const servicios = await Promise.all(
    activos.map(async (nombre) => {
      try {
        const res = await fetch(`${env.urls[nombre]}/health`, { signal: AbortSignal.timeout(3000) });
        return { servicio: nombre, estado: res.ok ? 'ok' : 'error' };
      } catch {
        return { servicio: nombre, estado: 'caido' };
      }
    })
  );
  return { estado: servicios.every((s) => s.estado === 'ok') ? 'ok' : 'degradado', servicios };
}

function crearGateway() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: env.frontendUrl.split(',').map((o) => o.trim()) }));

  // Salud agregada de los tres servicios. Responde 503 si alguno falla.
  app.get('/api/health', async (_req, res) => {
    const r = await salud();
    res.status(r.estado === 'ok' ? 200 : 503).json(r);
  });

  // Un proxy por servicio. El cuerpo no se lee aquí: pasa tal cual al servicio.
  const proxies = Object.fromEntries(
    SERVICIOS_PROXY.map((nombre) => [
      nombre,
      createProxyMiddleware({
        router: () => env.urls[nombre],
        target: env.urls[nombre],
        changeOrigin: true,
        xfwd: true,
        proxyTimeout: 30000,
        on: {
          // Nadie de afuera puede hacerse pasar por otro servicio.
          proxyReq: (proxyReq) => proxyReq.removeHeader('x-servicio-token'),
          error: (err, _req, res) => {
            console.error(`[gateway] ${nombre}:`, err.message);
            if (res.headersSent) return res.end();
            res.writeHead(503, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: `El servicio de ${nombre} no está disponible. Intente nuevamente en unos minutos.` }));
          },
        },
      }),
    ])
  );

  app.use((req, res, next) => {
    const servicio = servicioPara(req.originalUrl);
    if (!servicio) return next();
    return proxies[servicio](req, res, next);
  });

  app.use((_req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));
  return app;
}

module.exports = { crearGateway, salud, RUTAS };
