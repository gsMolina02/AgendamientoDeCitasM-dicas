const { crearCliente } = require('@citasmed/compartido');

const notificaciones = crearCliente('notificaciones');

/**
 * Pide al servicio de Notificaciones (MS3) que envíe el código de activación (RF-001).
 * Si MS3 no está disponible el registro no falla: el paciente puede pedir que se reenvíe el código.
 */
async function enviarCodigoActivacion(usuario, codigo) {
  try {
    await notificaciones('/internal/correos/activacion', {
      method: 'POST',
      body: { usuarioId: usuario.id, nombres: usuario.nombres, email: usuario.correo, codigo },
    });
    return true;
  } catch (err) {
    console.error('[usuarios] No se pudo enviar el código de activación:', err.message);
    return false;
  }
}

async function enviarCodigoRecuperacion(usuario, codigo) {
  try {
    await notificaciones('/internal/correos/recuperacion', {
      method: 'POST',
      body: { usuarioId: usuario.id, nombres: usuario.nombres, email: usuario.correo, codigo },
    });
    return true;
  } catch (err) {
    console.error('[usuarios] No se pudo enviar el código de recuperación:', err.message);
    return false;
  }
}

async function enviarResolucionMedico(usuario, { decision, observacion }) {
  try {
    await notificaciones('/internal/correos/solicitud-medico', {
      method: 'POST',
      body: {
        usuarioId: usuario.id,
        nombres: usuario.nombres,
        email: usuario.correo,
        decision,
        observacion: observacion || null,
      },
    });
    return true;
  } catch (err) {
    console.error('[usuarios] No se pudo enviar la notificación de resolución médica:', err.message);
    return false;
  }
}

async function enviarEstadoCuenta(usuario, { estado, motivo }) {
  try {
    await notificaciones('/internal/correos/estado-cuenta', {
      method: 'POST',
      body: {
        usuarioId: usuario.id,
        nombres: usuario.nombres,
        email: usuario.correo,
        estado,
        motivo: motivo || null,
      },
    });
    return true;
  } catch (err) {
    console.error('[usuarios] No se pudo enviar la notificación de estado de cuenta:', err.message);
    return false;
  }
}

module.exports = { enviarCodigoActivacion, enviarCodigoRecuperacion, enviarResolucionMedico, enviarEstadoCuenta };
