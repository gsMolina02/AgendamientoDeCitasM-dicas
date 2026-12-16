const { Router } = require('express');
const { asyncHandler, crearAutenticar, permitirRoles } = require('@citasmed/compartido');
const ctrl = require('./controllers/agenda.controller');
const { usuarios } = require('./services/personas');

// El JWT se valida aquí y la cuenta se confirma con el servicio de Usuarios (caché de 30 s).
const autenticar = crearAutenticar((id) => usuarios.obtener(id));
const paciente = [autenticar, permitirRoles('paciente')];
const medico = [autenticar, permitirRoles('medico')];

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

publicas.get('/agente', paciente, asyncHandler(ctrl.bienvenidaAgente)); // RF-011
publicas.post('/agente/mensaje', paciente, asyncHandler(ctrl.mensajeAgente)); // RF-011

// Pendientes (Daniela). Tablas ya listas en el esquema "citas":
//   RF-005 PATCH /citas/:id/asistencia      -> cita.estado ('atendida' | 'inasistencia'), cita.observaciones
//   RF-009 POST  /citas/:id/cancelar        -> cita.estado = 'cancelada' + cita_cancelada (motivo, cancelada_por);
//                                              avisar a MS3 con notificarCita(cita, 'cancelacion') de services/notificaciones.cliente.js
//   RF-007 GET   /reportes/...              -> consultas sobre cita y reagendamiento (nombres con services/personas.js)
//   RF-012 GET/PUT /admin/agente            -> agente_ia (rangos en AgenteIA.RANGOS)
// El gateway ya reenvía /api/reportes y /api/admin/agente a este servicio.

module.exports = { publicas, autenticar };
