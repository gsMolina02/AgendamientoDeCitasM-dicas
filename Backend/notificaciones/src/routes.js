const { Router } = require('express');
const { asyncHandler, crearAutenticar, crearUsuariosRemotos, permitirRoles, soloServicios } = require('@citasmed/compartido');
const servicio = require('./services/notificaciones.service');

const usuarios = crearUsuariosRemotos();
const autenticar = crearAutenticar((id) => usuarios.obtener(id));

// Rutas públicas (gateway: /api/notificaciones). Bitácora de correos para el administrador.
const publicas = Router();
publicas.get(
  '/notificaciones',
  autenticar,
  permitirRoles('admin'),
  asyncHandler(async (req, res) => res.json(await servicio.listar(req.query)))
);

// Rutas internas: las llaman Usuarios (MS1) y Citas (MS2).
const internas = Router();
internas.use(soloServicios);
internas.post(
  '/correos/activacion',
  asyncHandler(async (req, res) => res.json({ enviado: await servicio.enviarActivacion(req.body) }))
);
internas.post(
  '/correos/recuperacion',
  asyncHandler(async (req, res) => res.json({ enviado: await servicio.enviarRecuperacion(req.body) }))
);
internas.post(
  '/correos/solicitud-medico',
  asyncHandler(async (req, res) => res.json({ enviado: await servicio.enviarResolucionMedico(req.body) }))
);
internas.post(
  '/correos/estado-cuenta',
  asyncHandler(async (req, res) => res.json({ enviado: await servicio.enviarEstadoCuenta(req.body) }))
);
internas.post(
  '/citas',
  asyncHandler(async (req, res) => {
    servicio.notificarCita(req.body);
    res.status(202).json({ aceptado: true });
  })
);

module.exports = { publicas, internas };
