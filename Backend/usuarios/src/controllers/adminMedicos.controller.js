const fs = require('fs');
const path = require('path');
const { HttpError } = require('@citasmed/compartido');
const { sequelize, Usuario, Medico, Persona, INCLUIR_USUARIO } = require('../models');
const { validarResolucionMedico } = require('../utils/validaciones');
const { DIRECTORIO_LICENCIAS } = require('../middlewares/licencia');
const { enviarResolucionMedico } = require('../services/notificaciones.cliente');

const ESTADOS_FILTRO = ['pendiente', 'aprobada', 'rechazada'];

function formatearSolicitud(usuario) {
  const p = usuario.persona || {};
  const m = usuario.medico || {};
  return {
    id: usuario.id,
    nombres: p.nombresCompletos,
    email: usuario.correo,
    cedula: p.cedula,
    telefono: p.telefono,
    direccion: p.direccion,
    fechaNacimiento: p.fechaNacimiento,
    fechaSolicitud: usuario.fechaRegistro,
    estadoCuenta: usuario.estado,
    consultorio: m.nombreConsultorio,
    direccionConsultorio: m.direccionConsultorio,
    modalidad: m.modalidadAtencion,
    licencia: m.licenciaProfesional,
    tieneLicencia: Boolean(m.licenciaProfesional),
    estadoSolicitud: m.estadoSolicitud,
    subsanacionSolicitada: m.estadoSolicitud === 'pendiente' && Boolean(m.fechaRevision),
    fechaRevision: m.fechaRevision,
    observacionRevision: m.observacionRevision,
  };
}

// RF-006: lista las solicitudes de médicos (por estado o todas) junto con los totales.
async function listar(req, res) {
  const estado = String(req.query.estado || 'pendiente').toLowerCase();
  const whereMedico = ESTADOS_FILTRO.includes(estado) ? { estadoSolicitud: estado } : {};

  const [filas, conteos] = await Promise.all([
    Usuario.findAll({
      include: [
        { model: Persona, as: 'persona', required: true },
        { model: Medico, as: 'medico', required: true, where: whereMedico },
      ],
      order: [
        ['fechaRegistro', 'DESC'],
        ['id', 'DESC'],
      ],
    }),
    Promise.all(ESTADOS_FILTRO.map((e) => Medico.count({ where: { estadoSolicitud: e } }))),
  ]);

  const conteo = Object.fromEntries(ESTADOS_FILTRO.map((e, i) => [e, conteos[i]]));
  res.json({
    conteo,
    solicitudes: filas.map(formatearSolicitud),
  });
}

// RF-006: entrega el archivo PDF de la licencia profesional para validación administrativa.
async function verLicencia(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Identificador de médico inválido');

  const medico = await Medico.findByPk(id);
  if (!medico || !medico.licenciaProfesional) {
    throw new HttpError(404, 'Esta solicitud no tiene una licencia PDF adjunta');
  }

  const archivo = path.basename(medico.licenciaProfesional);
  const ruta = path.join(DIRECTORIO_LICENCIAS, archivo);
  if (!fs.existsSync(ruta)) {
    throw new HttpError(404, 'El archivo PDF de la licencia no se encontró en el servidor');
  }

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${archivo}"`);
  fs.createReadStream(ruta).pipe(res);
}

// RF-006 / RN-03: aprueba, solicita subsanación o rechaza definitivamente una solicitud médica.
async function resolver(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Identificador de médico inválido');

  const { decision, observacion } = req.body || {};
  const errores = validarResolucionMedico({ decision, observacion });
  if (Object.keys(errores).length) throw new HttpError(400, 'Revise los datos de la resolución', errores);

  const obsLimpia = observacion !== undefined && observacion !== null ? String(observacion).trim() || null : null;

  const usuario = await Usuario.findByPk(id, { include: INCLUIR_USUARIO });
  if (!usuario || !usuario.medico) throw new HttpError(404, 'Solicitud de médico no encontrada');

  if (usuario.medico.estadoSolicitud !== 'pendiente') {
    throw new HttpError(400, `Esta solicitud ya fue procesada (${usuario.medico.estadoSolicitud})`);
  }

  await sequelize.transaction(async (transaction) => {
    const ahora = new Date();
    if (decision === 'aprobar') {
      await usuario.update({ estado: 'activa' }, { transaction });
      await usuario.medico.update(
        {
          estadoSolicitud: 'aprobada',
          fechaRevision: ahora,
          observacionRevision: obsLimpia,
          revisadoPor: req.usuario.id,
        },
        { transaction }
      );
    } else if (decision === 'subsanar') {
      await usuario.update({ estado: 'pendiente' }, { transaction });
      await usuario.medico.update(
        {
          estadoSolicitud: 'pendiente',
          fechaRevision: ahora,
          observacionRevision: obsLimpia,
          revisadoPor: req.usuario.id,
        },
        { transaction }
      );
    } else {
      await usuario.update({ estado: 'rechazada' }, { transaction });
      await usuario.medico.update(
        {
          estadoSolicitud: 'rechazada',
          fechaRevision: ahora,
          observacionRevision: obsLimpia,
          revisadoPor: req.usuario.id,
        },
        { transaction }
      );
    }
  });

  await enviarResolucionMedico(usuario, { decision, observacion: obsLimpia });

  const actualizado = await Usuario.findByPk(id, { include: INCLUIR_USUARIO });
  const mensajes = {
    aprobar: `La cuenta de ${actualizado.nombres} fue aprobada y notificada por correo.`,
    subsanar: `Se solicitó a ${actualizado.nombres} subsanar su documentación por correo.`,
    rechazar: `Se rechazó definitivamente la solicitud de ${actualizado.nombres} (cédula y correo bloqueados).`,
  };

  res.json({
    mensaje: mensajes[decision],
    solicitud: formatearSolicitud(actualizado),
  });
}

module.exports = { listar, verLicencia, resolver, formatearSolicitud };
