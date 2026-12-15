// Tareas periódicas del servidor: recordatorios 24 h (RF-010) y limpieza de reservas vencidas (RF-015).
const { enviarRecordatorios } = require('../services/notificaciones.service');
const { limpiarReservasVencidas } = require('../services/citas.service');

const INTERVALO_MS = 5 * 60 * 1000;
let enCurso = false;

async function ejecutar() {
  if (enCurso) return; // evita solapamientos si una ejecución tarda más que el intervalo
  enCurso = true;
  try {
    await limpiarReservasVencidas();
    const n = await enviarRecordatorios();
    if (n) console.log(`[tareas] ${n} recordatorio(s) procesado(s)`);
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

module.exports = { iniciarTareas, ejecutar };
