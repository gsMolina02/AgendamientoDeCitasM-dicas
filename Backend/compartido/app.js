const express = require('express');
const HttpError = require('./httpError');

function manejarErrores(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, detalles: err.detalles });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON inválido' });
  }
  if (err.name === 'SequelizeUniqueConstraintError') {
    return res.status(409).json({ error: 'El registro ya existe' });
  }
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
}

/**
 * Aplicación Express base de un microservicio.
 * - publicas: rutas que el gateway expone en /api
 * - internas: rutas /internal que solo usan los otros servicios
 * - salud: función que comprueba sus dependencias (p. ej. la base de datos)
 */
function crearApp({ nombre, publicas, internas, salud }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', async (_req, res) => {
    try {
      if (salud) await salud();
      res.json({ servicio: nombre, estado: 'ok' });
    } catch (err) {
      res.status(503).json({ servicio: nombre, estado: 'error', error: err.message });
    }
  });
  if (publicas) app.use('/api', publicas);
  if (internas) app.use('/internal', internas);

  app.use((_req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));
  app.use(manejarErrores);
  return app;
}

module.exports = { crearApp, manejarErrores };
