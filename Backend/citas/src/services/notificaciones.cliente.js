const { crearCliente } = require('@citasmed/compartido');
const { usuarios } = require('./personas');

const notificaciones = crearCliente('notificaciones');

const contacto = (u) => ({ id: u.id, nombres: u.nombres, email: u.email });

/**
 * Avisa a Notificaciones (MS3) de un evento de una cita (RF-010). El aviso lleva los datos del
 * paciente y del médico para que MS3 no tenga que consultar a otros servicios.
 * MS3 responde 202 y envía los correos en segundo plano.
 * tipo: confirmacion | cancelacion | reagendamiento | recordatorio
 */
async function avisar(cita, tipo, extra = {}) {
  const personas = await usuarios.obtenerVarios([cita.pacienteId, cita.medicoId]);
  const paciente = personas.get(cita.pacienteId);
  const medico = personas.get(cita.medicoId);
  if (!paciente || !medico) throw new Error(`Faltan datos del paciente o del médico de la cita ${cita.id}`);

  await notificaciones('/internal/citas', {
    method: 'POST',
    body: {
      tipo,
      cita: {
        id: cita.id,
        inicio: cita.inicio,
        fin: cita.fin,
        modalidad: cita.modalidad,
        direccion: cita.direccion,
        enlaceVideollamada: cita.enlaceVideollamada,
        motivo: cita.motivo,
        motivoCancelacion: cita.cancelacion?.motivo ?? null,
      },
      paciente: contacto(paciente),
      medico: contacto(medico),
      extra: extra.anterior ? { anterior: extra.anterior } : {},
    },
  });
}

// Versión que no bloquea la respuesta HTTP: agendar no depende de que el correo salga (RF-010 3.1).
function notificarCita(cita, tipo, extra) {
  avisar(cita, tipo, extra).catch((err) => console.error(`[citas] Aviso ${tipo} de la cita ${cita.id}:`, err.message));
}

module.exports = { avisar, notificarCita };
