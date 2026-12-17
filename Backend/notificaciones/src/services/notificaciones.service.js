const { Op, fn, col } = require('sequelize');
const { HttpError } = require('@citasmed/compartido');
const env = require('../config');
const Notificacion = require('../models/Notificacion');
const {
  enviarCorreo,
  enviarCodigoActivacion,
  enviarCodigoRecuperacion,
  enviarResolucionMedico: enviarCorreoResolucion,
  enviarCambioEstadoCuenta: enviarCorreoEstadoCuenta,
} = require('./email.service');
const { correoCita } = require('../templates/correoCita');

const INTENTOS = 3;
const TIPOS_CITA = ['confirmacion', 'cancelacion', 'reagendamiento', 'recordatorio'];
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// Envía un correo registrando cada intento; reintenta con espera creciente (RF-010 excepción 3.1).
async function entregar(registro, enviar) {
  for (let intento = 1; intento <= INTENTOS; intento += 1) {
    const r = await enviar();
    if (r.enviado) {
      return registro.update({ estado: 'enviado', intentos: intento, enviadoEn: new Date(), error: null });
    }
    await registro.update({ intentos: intento, error: r.error, estado: intento === INTENTOS ? 'fallido' : 'pendiente' });
    if (intento < INTENTOS) await espera(2000 * intento);
  }
  return registro;
}

const plantilla = (cita, tipo, destinatario, extra = {}) =>
  correoCita(cita, tipo, destinatario, { ...extra, enlacePlataforma: `${env.frontendUrl}/citas` });

/**
 * Valida el aviso que envía el servicio de Citas. El aviso trae todos los datos necesarios
 * (paciente, médico y cita), así MS3 no necesita consultar a otros servicios.
 */
function validarAviso({ tipo, cita, paciente, medico }) {
  const persona = (p) => p && p.id && p.nombres && p.email;
  if (!TIPOS_CITA.includes(tipo)) throw new HttpError(400, 'Tipo de notificación inválido');
  if (!cita?.id || !cita.inicio || !cita.modalidad) throw new HttpError(400, 'Faltan datos de la cita');
  if (!persona(paciente) || !persona(medico)) throw new HttpError(400, 'Faltan datos del paciente o del médico');
}

async function procesarCita({ tipo, cita, paciente, medico, extra = {} }) {
  const datos = {
    ...cita,
    inicio: new Date(cita.inicio),
    fin: cita.fin ? new Date(cita.fin) : null,
    paciente,
    medico,
  };
  const anterior = extra.anterior ? { anterior: new Date(extra.anterior) } : {};
  // El recordatorio solo lo recibe el paciente; el resto de eventos, ambas partes.
  const destinatarios = tipo === 'recordatorio' ? [paciente] : [paciente, medico];

  await Promise.all(
    destinatarios.map(async (usuario) => {
      const correo = plantilla(datos, tipo, usuario, anterior);
      const registro = await Notificacion.create({
        citaId: cita.id,
        usuarioId: usuario.id,
        tipo,
        destinatario: usuario.email,
        asunto: correo.subject,
      });
      return entregar(registro, () => enviarCorreo({ to: usuario.email, ...correo }));
    })
  );
}

/**
 * Recibe el aviso y responde de inmediato: el envío ocurre en segundo plano para que
 * agendar una cita no dependa de que el correo salga (RF-010 3.1).
 */
function notificarCita(aviso) {
  validarAviso(aviso);
  setImmediate(() => {
    procesarCita(aviso).catch((err) => console.error(`[notificaciones] ${aviso.tipo} de la cita ${aviso.cita.id}:`, err.message));
  });
}

// RF-001: código de activación. Se espera el resultado para informar a MS1 si salió.
async function enviarActivacion({ usuarioId, nombres, email, codigo }) {
  if (!email || !nombres || !/^\d{6}$/.test(String(codigo))) throw new HttpError(400, 'Datos de activación incompletos');
  const registro = await Notificacion.create({
    usuarioId: usuarioId || null,
    tipo: 'activacion',
    destinatario: email,
    asunto: 'CitasMed - Código de activación de tu cuenta',
  });
  const r = await enviarCodigoActivacion({ nombres, email }, codigo);
  await registro.update(
    r.enviado ? { estado: 'enviado', intentos: 1, enviadoEn: new Date() } : { estado: 'fallido', intentos: 1, error: r.error }
  );
  return r.enviado;
}

// RF-014: código de recuperación de contraseña.
async function enviarRecuperacion({ usuarioId, nombres, email, codigo }) {
  if (!email || !nombres || !/^\d{6}$/.test(String(codigo))) throw new HttpError(400, 'Datos de recuperación incompletos');
  const r = await enviarCodigoRecuperacion({ nombres, email }, codigo);
  try {
    await Notificacion.create({
      usuarioId: usuarioId || null,
      tipo: 'recuperacion',
      destinatario: email,
      asunto: 'CitasMed - Código para restablecer tu contraseña',
      estado: r.enviado ? 'enviado' : 'fallido',
      intentos: 1,
      enviadoEn: r.enviado ? new Date() : null,
      error: r.enviado ? null : r.error,
    });
  } catch (err) {
    console.error('[notificaciones] Bitácora recuperación:', err.message);
  }
  return r.enviado;
}

// RF-006: notificación al médico sobre aprobación, subsanación o rechazo de su solicitud.
async function enviarResolucionMedico({ usuarioId, nombres, email, decision, observacion }) {
  if (!email || !nombres || !['aprobar', 'subsanar', 'rechazar'].includes(decision)) {
    throw new HttpError(400, 'Datos de resolución médica incompletos');
  }
  const r = await enviarCorreoResolucion({ nombres, email }, { decision, observacion });
  const asuntos = {
    aprobar: 'CitasMed - Tu cuenta de médico fue aprobada',
    subsanar: 'CitasMed - Subsanación requerida en tu solicitud médica',
    rechazar: 'CitasMed - Solicitud de registro médico rechazada',
  };
  try {
    await Notificacion.create({
      usuarioId: usuarioId || null,
      tipo: 'solicitud_medico',
      destinatario: email,
      asunto: asuntos[decision],
      estado: r.enviado ? 'enviado' : 'fallido',
      intentos: 1,
      enviadoEn: r.enviado ? new Date() : null,
      error: r.enviado ? null : r.error,
    });
  } catch (err) {
    console.error('[notificaciones] Bitácora solicitud médica:', err.message);
  }
  return r.enviado;
}

// RF-013: notificación al usuario cuando su cuenta es dada de baja o reactivada.
async function enviarEstadoCuenta({ usuarioId, nombres, email, estado, motivo }) {
  if (!email || !nombres || !['inactiva', 'activa'].includes(estado)) {
    throw new HttpError(400, 'Datos de estado de cuenta incompletos');
  }
  const r = await enviarCorreoEstadoCuenta({ nombres, email }, { estado, motivo });
  const asunto = estado === 'inactiva' ? 'CitasMed - Tu cuenta ha sido desactivada' : 'CitasMed - Tu cuenta ha sido reactivada';
  try {
    await Notificacion.create({
      usuarioId: usuarioId || null,
      tipo: 'estado_cuenta',
      destinatario: email,
      asunto,
      estado: r.enviado ? 'enviado' : 'fallido',
      intentos: 1,
      enviadoEn: r.enviado ? new Date() : null,
      error: r.enviado ? null : r.error,
    });
  } catch (err) {
    console.error('[notificaciones] Bitácora estado de cuenta:', err.message);
  }
  return r.enviado;
}

// Bitácora para el administrador: GET /api/notificaciones
async function listar({ estado, tipo, citaId, limite = 50 } = {}) {
  const where = {};
  if (estado && Notificacion.ESTADOS.includes(estado)) where.estado = estado;
  if (tipo && Notificacion.TIPOS.includes(tipo)) where.tipo = tipo;
  if (citaId) where.citaId = Number(citaId);
  const filas = await Notificacion.findAll({ where, order: [['fechaCreacion', 'DESC']], limit: Math.min(Number(limite) || 50, 200) });

  const hace24h = new Date(Date.now() - 24 * 3600000);
  const conteo = await Notificacion.findAll({
    attributes: ['estado', [fn('COUNT', col('notificacion_id')), 'total']],
    where: { fechaCreacion: { [Op.gte]: hace24h } },
    group: ['estado'],
    raw: true,
  });
  const resumen = Object.fromEntries(Notificacion.ESTADOS.map((e) => [e, Number(conteo.find((c) => c.estado === e)?.total || 0)]));

  return { resumen24h: resumen, notificaciones: filas.map((n) => n.toJSON()) };
}

module.exports = {
  notificarCita,
  procesarCita,
  enviarActivacion,
  enviarRecuperacion,
  enviarResolucionMedico,
  enviarEstadoCuenta,
  listar,
  plantilla,
};
