const { Router } = require('express');
const { asyncHandler, crearAutenticar, permitirRoles, soloServicios } = require('@citasmed/compartido');
const cuentas = require('./services/cuentas.service');
const auth = require('./controllers/auth.controller');
const adminMedicos = require('./controllers/adminMedicos.controller');
const adminUsuarios = require('./controllers/adminUsuarios.controller');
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

// RF-006: revisión de solicitudes de registro de médicos.
publicas.get('/admin/medicos', autenticar, permitirRoles('admin'), asyncHandler(adminMedicos.listar));
publicas.get('/admin/medicos/:id/licencia', autenticar, permitirRoles('admin'), asyncHandler(adminMedicos.verLicencia));
publicas.patch('/admin/medicos/:id', autenticar, permitirRoles('admin'), asyncHandler(adminMedicos.resolver));

// RF-013: gestión y baja lógica de cuentas.
publicas.get('/admin/usuarios', autenticar, permitirRoles('admin'), asyncHandler(adminUsuarios.listar));
publicas.patch('/admin/usuarios/:id/estado', autenticar, permitirRoles('admin'), asyncHandler(adminUsuarios.cambiarEstado));

// Rutas internas (solo otros microservicios)
const internas = Router();
internas.use(soloServicios);
internas.get('/usuarios', asyncHandler(internos.obtenerVarios));
internas.get('/usuarios/resumen', asyncHandler(internos.resumenUsuarios));
internas.get('/usuarios/:id', asyncHandler(internos.obtenerUsuario));
internas.get('/medicos', asyncHandler(internos.listarMedicos));

module.exports = { publicas, internas, autenticar };
