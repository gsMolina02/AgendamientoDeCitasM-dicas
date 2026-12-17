const { Router } = require('express');
const { asyncHandler, crearAutenticar, permitirRoles, soloServicios } = require('@citasmed/compartido');
const ctrl = require('./controllers/agenda.controller');
const citasService = require('./services/citas.service');
const { usuarios } = require('./services/personas');

// El JWT se valida aquí y la cuenta se confirma con el servicio de Usuarios (caché de 30 s).
const autenticar = crearAutenticar((id) => usuarios.obtener(id));
const paciente = [autenticar, permitirRoles('paciente')];
const medico = [autenticar, permitirRoles('medico')];
const admin = [autenticar, permitirRoles('admin')];

// Rutas públicas (el gateway las expone en /api/...)
const publicas = Router();

publicas.get('/medicos', autenticar, asyncHandler(ctrl.listarMedicos)); // RF-002
publicas.get('/medicos/:id/disponibilidad', autenticar, asyncHandler(ctrl.disponibilidad)); // RF-002 / RF-015

publicas.get('/calendario', medico, asyncHandler(ctrl.obtenerCalendario)); // RF-004
publicas.put('/calendario', medico, asyncHandler(ctrl.guardarCalendario)); // RF-004
publicas.get('/calendario/agenda', medico, asyncHandler(ctrl.agenda)); // RF-004 vista semanal

publicas.post('/citas/reservas', paciente, asyncHandler(ctrl.crearReserva)); // RF-015
publicas.delete('/citas/reservas/:id', paciente, asyncHandler(ctrl.liberarReserva)); // RF-015
publicas.post('/citas', paciente, asyncHandler(ctrl.confirmarCita)); // RF-002
publicas.get('/citas/mias', autenticar, permitirRoles('paciente', 'medico'), asyncHandler(ctrl.misCitas));
publicas.patch('/citas/:id/cancelar', autenticar, permitirRoles('paciente', 'medico'), asyncHandler(ctrl.cancelarCita)); // RF-009
publicas.patch('/citas/:id/asistencia', medico, asyncHandler(ctrl.registrarAsistencia)); // RF-005

publicas.get('/agente', paciente, asyncHandler(ctrl.bienvenidaAgente)); // RF-011
publicas.post('/agente/mensaje', paciente, asyncHandler(ctrl.mensajeAgente)); // RF-011

publicas.get('/admin/agente', admin, asyncHandler(ctrl.obtenerConfigAgente)); // RF-012
publicas.put('/admin/agente', admin, asyncHandler(ctrl.guardarConfigAgente)); // RF-012

// Pendientes (Daniela):
//   RF-007 GET   /reportes/...              -> MS4 Reportes (Python/FastAPI)

// Rutas internas (solo otros microservicios, ej. MS1 al dar de baja cuentas en RF-013)
const internas = Router();
internas.use(soloServicios);
internas.get('/citas/conteo-agendadas', asyncHandler(async (_req, res) => res.json(await citasService.contarAgendadasFuturas())));
internas.post('/citas/cancelar-por-baja', asyncHandler(async (req, res) => res.json(await citasService.cancelarCitasPorBaja(req.body))));

module.exports = { publicas, internas, autenticar };
