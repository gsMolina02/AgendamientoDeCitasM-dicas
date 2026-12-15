const { Op } = require('sequelize');
const env = require('../config/env');
const { Cita, Usuario, Notificacion } = require('../models');
const { enviarCorreo } = require('./email.service');
const { correoCita } = require('../templates/correoCita');

const INTENTOS = 3;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// Arma el contenido del correo (RF-010 paso 3: paciente, médico, fecha, hora, modalidad,
// dirección o enlace, tipo de notificación y enlace a la plataforma). Diseño en templates/correoCita.js
function plantilla(cita, tipo, destinatario, extra = {}) {
  return correoCita(cita, tipo, destinatario, { ...extra, enlacePlataforma: `${env.frontendUrl}/citas` });
}

// Envía un correo registrando cada intento; reintenta con espera creciente (RF-010 excepción 3.1).
async function entregar(registro, correo) {
  for (let intento = 1; intento <= INTENTOS; intento += 1) {
    const r = await enviarCorreo({ to: registro.destinatario, ...correo });
    if (r.enviado) {
      return registro.update({ estado: 'enviado', intentos: intento, enviadoEn: new Date(), error: null });
    }
    await registro.update({ intentos: intento, error: r.error, estado: intento === INTENTOS ? 'fallido' : 'pendiente' });
    if (intento < INTENTOS) await espera(2000 * intento);
  }
  return registro;
}

async function procesar(citaId, tipo, extra) {
  const cita = await Cita.findByPk(citaId, {
    include: [
      { model: Usuario, as: 'paciente' },
      { model: Usuario, as: 'medico' },
    ],
  });
  if (!cita) return;
  // El recordatorio solo lo recibe el paciente; el resto de eventos, ambas partes.
  const destinatarios = tipo === 'recordatorio' ? [cita.paciente] : [cita.paciente, cita.medico];

  await Promise.all(
    destinatarios.map(async (usuario) => {
      const correo = plantilla(cita, tipo, usuario, extra);
      const registro = await Notificacion.create({
        citaId: cita.id,
        usuarioId: usuario.id,
        tipo,
        destinatario: usuario.email,
        asunto: correo.subject,
      });
      return entregar(registro, correo);
    })
  );
}

/**
 * Dispara la notificación sin bloquear la respuesta HTTP: el agendamiento no depende
 * de que el correo salga (RF-010 3.1). tipo: confirmacion | cancelacion | reagendamiento | recordatorio
 */
function notificarCita(citaId, tipo, extra = {}) {
  setImmediate(() => {
    procesar(citaId, tipo, extra).catch((err) => console.error(`Notificación ${tipo} de la cita ${citaId}:`, err.message));
  });
}

/**
 * RF-010 paso 5: recordatorio 24 h antes. Si la cita se agendó con menos de 24 h de
 * anticipación, se envía de todos modos una vez transcurrida al menos 1 h desde que se programó.
 */
async function enviarRecordatorios() {
  const ahora = new Date();
  const citas = await Cita.findAll({
    where: {
      estado: 'agendada',
      recordatorioEnviado: false,
      inicio: { [Op.gt]: ahora, [Op.lte]: new Date(ahora.getTime() + 24 * 3600000) },
      programadaEn: { [Op.lte]: new Date(ahora.getTime() - 3600000) },
    },
    attributes: ['id'],
  });
  for (const { id } of citas) {
    // Se marca antes de enviar para que dos ejecuciones seguidas no dupliquen el correo.
    const [marcadas] = await Cita.update({ recordatorioEnviado: true }, { where: { id, recordatorioEnviado: false } });
    if (marcadas) await procesar(id, 'recordatorio').catch((err) => console.error(`Recordatorio cita ${id}:`, err.message));
  }
  return citas.length;
}

module.exports = { notificarCita, enviarRecordatorios, plantilla };
