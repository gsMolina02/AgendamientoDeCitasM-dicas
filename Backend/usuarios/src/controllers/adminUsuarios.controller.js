const { HttpError, tiempo } = require('@citasmed/compartido');
const { Usuario, INCLUIR_USUARIO } = require('../models');
const { validarCambioEstadoUsuario } = require('../utils/validaciones');
const { contarAgendadasFuturas, cancelarCitasPorBaja } = require('../services/citas.cliente');
const { enviarEstadoCuenta } = require('../services/notificaciones.cliente');

function formatearUsuario(usuario, conteos = { paciente: {}, medico: {} }, adminId = null) {
  const rol = usuario.rol;
  const citasAgendadas =
    rol === 'medico' ? Number(conteos.medico?.[usuario.id] || 0) : rol === 'paciente' ? Number(conteos.paciente?.[usuario.id] || 0) : 0;

  return {
    id: usuario.id,
    nombres: usuario.persona?.nombresCompletos || '',
    email: usuario.correo,
    cedula: usuario.persona?.cedula || '',
    telefono: usuario.persona?.telefono || '',
    rol,
    estado: usuario.estado,
    registro: usuario.fechaRegistro,
    motivoBaja: usuario.motivoBaja,
    fechaBaja: usuario.fechaBaja,
    citasAgendadas,
    esPropia: usuario.id === adminId,
  };
}

// RF-013: lista todos los usuarios registrados con su estado y citas futuras agendadas.
async function listar(req, res) {
  const [filas, conteos] = await Promise.all([
    Usuario.findAll({
      include: INCLUIR_USUARIO,
      order: [
        ['fechaRegistro', 'DESC'],
        ['id', 'DESC'],
      ],
    }),
    contarAgendadasFuturas(),
  ]);

  res.json({
    usuarios: filas.map((u) => formatearUsuario(u, conteos, req.usuario.id)),
  });
}

// RF-013: baja lógica (estado = 'inactiva') o reactivación (estado = 'activa') de una cuenta.
async function cambiarEstado(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Identificador de usuario inválido');

  const { estado, motivo } = req.body || {};
  const esPropia = id === req.usuario.id;
  const errores = validarCambioEstadoUsuario({ estado, motivo, esPropia });
  if (Object.keys(errores).length) {
    throw new HttpError(400, Object.values(errores)[0], errores);
  }

  const usuario = await Usuario.findByPk(id, { include: INCLUIR_USUARIO });
  if (!usuario) throw new HttpError(404, 'Usuario no encontrado');

  if (estado === 'inactiva') {
    if (usuario.estado !== 'activa') {
      throw new HttpError(400, 'Solo se pueden dar de baja cuentas activas');
    }
    const motivoLimpio = String(motivo).trim();
    await usuario.update({
      estado: 'inactiva',
      motivoBaja: motivoLimpio,
      fechaBaja: tiempo.hoyLocal(),
      dadoDeBajaPor: req.usuario.id,
    });

    const resultadoCitas = await cancelarCitasPorBaja({
      usuarioId: usuario.id,
      rol: usuario.rol,
      motivo: motivoLimpio,
    });
    await enviarEstadoCuenta(usuario, { estado: 'inactiva', motivo: motivoLimpio });

    const canceladas = Number(resultadoCitas?.canceladas || 0);
    const detalleCitas = canceladas > 0 ? ` Se cancelaron automáticamente ${canceladas} cita(s) futura(s).` : '';
    return res.json({
      mensaje: `La cuenta de ${usuario.nombres} fue desactivada.${detalleCitas}`,
      citasCanceladas: canceladas,
      usuario: formatearUsuario(usuario, { paciente: {}, medico: {} }, req.usuario.id),
    });
  }

  // Reactivación (solo cuentas previamente dadas de baja)
  if (usuario.estado !== 'inactiva') {
    throw new HttpError(400, 'Solo se pueden reactivar cuentas que hayan sido dadas de baja');
  }

  await usuario.update({
    estado: 'activa',
    motivoBaja: null,
    fechaBaja: null,
    dadoDeBajaPor: null,
  });
  await enviarEstadoCuenta(usuario, { estado: 'activa' });

  return res.json({
    mensaje: `La cuenta de ${usuario.nombres} fue reactivada correctamente.`,
    citasCanceladas: 0,
    usuario: formatearUsuario(usuario, { paciente: {}, medico: {} }, req.usuario.id),
  });
}

module.exports = { listar, cambiarEstado, formatearUsuario };
