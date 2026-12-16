const cal = require('../services/calendario.service');
const citas = require('../services/citas.service');
const agente = require('../services/agente.service');
const { tiempo: t } = require('@citasmed/compartido');

// Rango por defecto: desde hoy, `dias` días hacia adelante.
function rango(query, dias) {
  const desde = query.desde || t.hoyLocal();
  return { desde, hasta: query.hasta || t.sumarDias(desde, dias - 1) };
}

// ---- Médicos y disponibilidad (RF-002) ----
const listarMedicos = async (_req, res) => res.json(await cal.listarMedicos());

async function disponibilidad(req, res) {
  const { desde, hasta } = rango(req.query, 14);
  res.json({ medicoId: Number(req.params.id), dias: await cal.disponibilidad(Number(req.params.id), desde, hasta) });
}

// ---- Calendario del médico (RF-004) ----
const obtenerCalendario = async (req, res) => res.json({ dias: await cal.obtenerConfiguracion(req.usuario.id) });

async function guardarCalendario(req, res) {
  const dias = await cal.guardarConfiguracion(req.usuario.id, req.body.dias);
  res.json({ mensaje: 'Horario de atención actualizado', dias });
}

async function agenda(req, res) {
  const { desde, hasta } = rango(req.query, 7);
  res.json({ dias: await cal.vistaMedico(req.usuario.id, desde, hasta) });
}

// ---- Reservas temporales y citas (RF-015, RF-002) ----
const crearReserva = async (req, res) => res.status(201).json(await citas.crearReserva(req.usuario.id, req.body));

async function liberarReserva(req, res) {
  await citas.liberarReserva(req.usuario.id, req.params.id);
  res.status(204).end();
}

async function confirmarCita(req, res) {
  const cita = await citas.confirmarCita(req.usuario.id, req.body);
  res.status(201).json({ mensaje: 'Cita agendada correctamente', cita });
}

const misCitas = async (req, res) => res.json(await citas.misCitas(req.usuario, req.query));

async function cancelarCita(req, res) {
  const cita = await citas.cancelarCita(req.usuario, req.params.id, req.body);
  res.json({ mensaje: 'Cita cancelada correctamente', cita });
}

async function registrarAsistencia(req, res) {
  const cita = await citas.registrarAsistencia(req.usuario.id, req.params.id, req.body);
  res.json({ mensaje: 'Asistencia registrada correctamente', cita });
}

// ---- Agente conversacional (RF-011, RF-012) ----
const bienvenidaAgente = async (req, res) => res.json(await agente.bienvenida(req.usuario));
const mensajeAgente = async (req, res) => res.json(await agente.conversar(req.usuario, req.body));
const obtenerConfigAgente = async (_req, res) => res.json(await agente.obtenerConfig());

async function guardarConfigAgente(req, res) {
  const config = await agente.actualizarConfig(req.body);
  res.json({ mensaje: 'Parámetros del asistente actualizados', config });
}

module.exports = {
  listarMedicos,
  disponibilidad,
  obtenerCalendario,
  guardarCalendario,
  agenda,
  crearReserva,
  liberarReserva,
  confirmarCita,
  misCitas,
  cancelarCita,
  registrarAsistencia,
  bienvenidaAgente,
  mensajeAgente,
  obtenerConfigAgente,
  guardarConfigAgente,
};
