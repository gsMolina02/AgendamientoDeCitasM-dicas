const { HttpError } = require('@citasmed/compartido');
const { Usuario, Medico, Paciente, INCLUIR_USUARIO } = require('../models');
const cuentas = require('../services/cuentas.service');

// API interna de MS1: la usan Citas (MS2) y Notificaciones (MS3) para obtener datos de usuarios.

function idsDe(query) {
  return String(query.ids || '')
    .split(',')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
}

// GET /internal/usuarios/:id
async function obtenerUsuario(req, res) {
  const usuario = await cuentas.buscarPorId(Number(req.params.id));
  if (!usuario) throw new HttpError(404, 'Usuario no encontrado');
  res.json(usuario.toInterno());
}

// GET /internal/usuarios?ids=1,2,3
async function obtenerVarios(req, res) {
  const ids = idsDe(req.query);
  if (!ids.length) return res.json([]);
  const usuarios = await cuentas.buscarVarios(ids.slice(0, 500));
  res.json(usuarios.map((u) => u.toInterno()));
}

// GET /internal/medicos?activos=true&ids=1,2  -> médicos con su perfil profesional.
// activos=true: cuenta activa y solicitud aprobada (RF-006).
async function listarMedicos(req, res) {
  const ids = idsDe(req.query);
  const where = {};
  if (ids.length) where.id = ids;
  if (req.query.activos === 'true') where.estado = 'activa';

  const include = INCLUIR_USUARIO.map((i) =>
    i.as === 'medico'
      ? { model: Medico, as: 'medico', required: true, where: req.query.activos === 'true' ? { estadoSolicitud: 'aprobada' } : undefined }
      : i
  );
  const medicos = await Usuario.findAll({ where, include });
  medicos.sort((a, b) => a.nombres.localeCompare(b.nombres, 'es'));
  res.json(medicos.map((m) => m.toInterno()));
}

// GET /internal/usuarios/resumen -> conteo agregado para MS4 Reportes (RF-007).
async function resumenUsuarios(_req, res) {
  const [pacientesActivos, medicosActivos, solicitudesPendientes] = await Promise.all([
    Usuario.count({
      where: { estado: 'activa' },
      include: [{ model: Paciente, as: 'paciente', required: true }],
    }),
    Usuario.count({
      where: { estado: 'activa' },
      include: [{ model: Medico, as: 'medico', required: true, where: { estadoSolicitud: 'aprobada' } }],
    }),
    Medico.count({ where: { estadoSolicitud: 'pendiente' } }),
  ]);
  res.json({ pacientesActivos, medicosActivos, solicitudesPendientes });
}

module.exports = { obtenerUsuario, obtenerVarios, listarMedicos, resumenUsuarios };
