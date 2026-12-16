const { Router } = require('express');
const { asyncHandler, crearAutenticar, soloServicios } = require('@citasmed/compartido');
const cuentas = require('./services/cuentas.service');
const auth = require('./controllers/auth.controller');
const internos = require('./controllers/internos.controller');
const { subirLicencia } = require('./middlewares/licencia');

// En este servicio la cuenta se confirma directamente en su base de datos.
const autenticar = crearAutenticar((id) => cuentas.buscarPorId(id));

// Rutas públicas (el gateway las expone en /api/...)
const publicas = Router();
publicas.post('/auth/registro', asyncHandler(auth.registrarPaciente)); // RF-001
publicas.post('/auth/registro-medico', subirLicencia, asyncHandler(auth.registrarMedico)); // RF-003
publicas.post('/auth/verificar', asyncHandler(auth.verificarCuenta)); // RF-001
publicas.post('/auth/reenviar-codigo', asyncHandler(auth.reenviarCodigo)); // RF-001
publicas.post('/auth/login', asyncHandler(auth.login)); // RF-008
publicas.get('/auth/perfil', autenticar, asyncHandler(auth.perfil));
publicas.post('/auth/recuperar', asyncHandler(auth.solicitarRecuperacion)); // RF-014
publicas.post('/auth/restablecer', asyncHandler(auth.restablecerContrasena)); // RF-014

// Pendientes (Daniela). Tablas ya listas en el esquema "usuarios":
//   RF-006 /admin/medicos                  -> medico.estado_solicitud, fecha_revision, observacion_revision, revisado_por
//   RF-013 /admin/usuarios                 -> usuario.estado = 'inactiva', motivo_baja, fecha_baja, dado_de_baja_por
// El gateway ya reenvía /api/admin/usuarios y /api/admin/medicos a este servicio.
// Proteger con: autenticar, permitirRoles('admin') (de @citasmed/compartido).

// Rutas internas (solo otros microservicios)
const internas = Router();
internas.use(soloServicios);
internas.get('/usuarios', asyncHandler(internos.obtenerVarios));
internas.get('/usuarios/:id', asyncHandler(internos.obtenerUsuario));
internas.get('/medicos', asyncHandler(internos.listarMedicos));

module.exports = { publicas, internas, autenticar };
