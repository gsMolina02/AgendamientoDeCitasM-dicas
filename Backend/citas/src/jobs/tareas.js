// Tareas periódicas de MS2: recordatorios 24 h (RF-010) y limpieza de reservas vencidas (RF-015).
const { Op } = require('sequelize');
const { Cita } = require('../models');
const { limpiarReservasVencidas } = require('../services/citas.service');
const { avisar } = require('../services/notificaciones.cliente');

const INTERVALO_MS = 5 * 60 * 1000;
let enCurso = false;

/**
 * RF-010 paso 5: recordatorio 24 h antes. Si la cita se agendó con menos de 24 h de
 * anticipación, se envía de todos modos una vez transcurrida al menos 1 h desde que se programó.
 * MS2 detecta las citas y Notificaciones (MS3) envía el correo.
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
  });
  let enviados = 0;
  for (const cita of citas) {
    // Se marca antes de avisar para que dos ejecuciones seguidas no dupliquen el correo.
    const [marcadas] = await Cita.update({ recordatorioEnviado: true }, { where: { id: cita.id, recordatorioEnviado: false } });
    if (!marcadas) continue;
    try {
      await avisar(cita, 'recordatorio');
      enviados += 1;
    } catch (err) {
      // MS3 no recibió el aviso: se desmarca para intentarlo en la siguiente ejecución.
      await Cita.update({ recordatorioEnviado: false }, { where: { id: cita.id } });
      console.error(`[tareas] Recordatorio de la cita ${cita.id}:`, err.message);
    }
  }
  return enviados;
}

async function ejecutar() {
  if (enCurso) return; // evita solapamientos si una ejecución tarda más que el intervalo
  enCurso = true;
  try {
    await limpiarReservasVencidas();
    const n = await enviarRecordatorios();
    if (n) console.log(`[tareas] ${n} recordatorio(s) enviado(s) a Notificaciones`);
  } catch (err) {
    console.error('[tareas]', err.message);
  } finally {
    enCurso = false;
  }
}

function iniciarTareas() {
  ejecutar();
  setInterval(ejecutar, INTERVALO_MS).unref();
}

module.exports = { iniciarTareas, ejecutar, enviarRecordatorios };
