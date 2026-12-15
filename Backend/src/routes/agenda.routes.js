const { Router } = require('express');
const ctrl = require('../controllers/agenda.controller');
const { autenticar, permitirRoles } = require('../middlewares/auth');
const asyncHandler = require('../utils/asyncHandler');

const paciente = [autenticar, permitirRoles('paciente')];
const medico = [autenticar, permitirRoles('medico')];

const medicos = Router();
medicos.get('/', autenticar, asyncHandler(ctrl.listarMedicos)); // RF-002
medicos.get('/:id/disponibilidad', autenticar, asyncHandler(ctrl.disponibilidad)); // RF-002 / RF-015

const calendario = Router();
calendario.get('/', medico, asyncHandler(ctrl.obtenerCalendario)); // RF-004
calendario.put('/', medico, asyncHandler(ctrl.guardarCalendario)); // RF-004
calendario.get('/agenda', medico, asyncHandler(ctrl.agenda)); // RF-004 vista semanal

const citas = Router();
citas.post('/reservas', paciente, asyncHandler(ctrl.crearReserva)); // RF-015
citas.delete('/reservas/:id', paciente, asyncHandler(ctrl.liberarReserva)); // RF-015
citas.post('/', paciente, asyncHandler(ctrl.confirmarCita)); // RF-002
citas.get('/mias', autenticar, permitirRoles('paciente', 'medico'), asyncHandler(ctrl.misCitas));

const agente = Router();
agente.get('/', paciente, asyncHandler(ctrl.bienvenidaAgente)); // RF-011
agente.post('/mensaje', paciente, asyncHandler(ctrl.mensajeAgente)); // RF-011

module.exports = { medicos, calendario, citas, agente };
