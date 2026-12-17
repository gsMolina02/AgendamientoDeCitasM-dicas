const { crearCliente } = require('@citasmed/compartido');

const citas = crearCliente('citas');

// Consulta a MS2 cuántas citas futuras agendadas tiene cada paciente o médico (RF-013).
async function contarAgendadasFuturas() {
  try {
    return await citas('/internal/citas/conteo-agendadas');
  } catch (err) {
    console.error('[usuarios] No se pudo consultar conteo de citas futuras:', err.message);
    return { paciente: {}, medico: {} };
  }
}

// Pide a MS2 cancelar automáticamente las citas futuras de una cuenta dada de baja (RF-013).
async function cancelarCitasPorBaja({ usuarioId, rol, motivo }) {
  try {
    return await citas('/internal/citas/cancelar-por-baja', {
      method: 'POST',
      body: { usuarioId, rol, motivo },
    });
  } catch (err) {
    console.error('[usuarios] No se pudieron cancelar las citas futuras por baja:', err.message);
    return { canceladas: 0, error: err.message };
  }
}

module.exports = { contarAgendadasFuturas, cancelarCitasPorBaja };
