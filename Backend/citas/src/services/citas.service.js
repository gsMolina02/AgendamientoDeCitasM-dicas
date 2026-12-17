const crypto = require('crypto');
const { Op, UniqueConstraintError } = require('sequelize');
const { HttpError, tiempo } = require('@citasmed/compartido');
const env = require('../config');
const { sequelize, Cita, BloqueHorario, AgenteIA, Reagendamiento, CitaCancelada } = require('../models');
const {
  modalidadPermitida,
  validarMotivoCancelacion,
  validarCancelacion,
  validarDatosAsistencia,
  validarAsistencia,
} = require('../utils/agenda');
const { bloqueEn } = require('./calendario.service');
const { medicoActivo, citasPublicas } = require('./personas');
const { notificarCita } = require('./notificaciones.cliente');

const MSG_OCUPADO = 'Este horario acaba de ser apartado por otro paciente. Por favor seleccione otro.';
const MSG_CRUCE_PACIENTE = 'Ya tiene otra cita agendada en ese horario. Por favor seleccione otra hora.';

// Impide que un mismo paciente tenga dos citas agendadas que se solapen en el tiempo.
async function verificarSinCrucePaciente(pacienteId, inicio, fin, { excluirCitaId = null, transaction } = {}) {
  const where = {
    pacienteId,
    estado: 'agendada',
    inicio: { [Op.lt]: fin },
    fin: { [Op.gt]: inicio },
  };
  if (excluirCitaId) where.id = { [Op.ne]: excluirCitaId };
  const cruce = await Cita.count({ where, transaction });
  if (cruce) throw new HttpError(409, MSG_CRUCE_PACIENTE);
}

function aFecha(valor) {
  const d = new Date(valor);
  if (!valor || Number.isNaN(d.getTime())) throw new HttpError(400, 'Fecha y hora de inicio inválidas');
  return d;
}

// Verifica que el instante sea un turno real del médico y que aún se pueda reservar.
async function validarTurno(medicoId, inicio, transaction) {
  const bloque = await bloqueEn(medicoId, inicio, transaction);
  if (!bloque) throw new HttpError(400, 'El horario seleccionado no pertenece al calendario del médico');
  if (inicio.getTime() <= Date.now() + env.margenReservaMin * 60000) {
    throw new HttpError(400, 'El horario seleccionado ya no está disponible para reservas');
  }
  return bloque;
}

const limpiarReservasVencidas = () => BloqueHorario.destroy({ where: { expiraEn: { [Op.lte]: new Date() } } });

/**
 * RF-015: bloqueo preventivo. Aparta el turno durante `minutosReserva` mientras el paciente
 * completa el formulario. El índice único reservas_turno_unico garantiza que solo un paciente
 * lo consiga aunque dos peticiones lleguen al mismo tiempo.
 */
async function crearReserva(pacienteId, { medicoId, inicio }) {
  medicoId = Number(medicoId);
  await medicoActivo(medicoId);
  const instante = aFecha(inicio);
  const bloque = await validarTurno(medicoId, instante);

  try {
    return await sequelize.transaction(async (transaction) => {
      // Un paciente solo sostiene una reserva a la vez; las vencidas se liberan.
      await BloqueHorario.destroy({
        where: { [Op.or]: [{ pacienteId }, { medicoId, inicio: instante, expiraEn: { [Op.lte]: new Date() } }] },
        transaction,
      });
      const ocupada = await Cita.count({ where: { medicoId, inicio: instante, estado: 'agendada' }, transaction });
      if (ocupada) throw new HttpError(409, MSG_OCUPADO);
      await verificarSinCrucePaciente(pacienteId, instante, bloque.fin, { transaction });

      const reserva = await BloqueHorario.create(
        { medicoId, pacienteId, inicio: instante, fin: bloque.fin, expiraEn: new Date(Date.now() + env.minutosReserva * 60000) },
        { transaction }
      );
      return {
        id: reserva.id,
        medicoId,
        inicio: reserva.inicio,
        fin: bloque.fin,
        modalidad: bloque.modalidad,
        expiraEn: reserva.expiraEn,
        segundosRestantes: env.minutosReserva * 60,
      };
    });
  } catch (err) {
    if (err instanceof UniqueConstraintError) throw new HttpError(409, MSG_OCUPADO);
    throw err;
  }
}

async function liberarReserva(pacienteId, reservaId) {
  await BloqueHorario.destroy({ where: { id: reservaId, pacienteId } });
}

function validarDatosCita({ motivo, telefonoContacto, modalidad }) {
  const errores = {};
  if (!motivo || String(motivo).trim().length < 5) errores.motivo = 'Describa el motivo de la consulta (mínimo 5 caracteres)';
  else if (String(motivo).length > 500) errores.motivo = 'El motivo no puede superar 500 caracteres';
  if (!/^\d{7,10}$/.test(String(telefonoContacto || ''))) errores.telefonoContacto = 'Teléfono de contacto inválido';
  if (!['presencial', 'virtual'].includes(modalidad)) errores.modalidad = 'Seleccione modalidad presencial o virtual';
  if (Object.keys(errores).length) throw new HttpError(400, 'Revise los datos de la cita', errores);
}

const esUuid = (v) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

/**
 * RF-002 pasos 5-8: confirma la cita sobre una reserva vigente. Todo ocurre en una transacción
 * con la reserva bloqueada (SELECT ... FOR UPDATE); el índice parcial `citas_turno_unico`
 * es la última barrera contra el doble agendamiento.
 */
async function confirmarCita(pacienteId, { reservaId, motivo, telefonoContacto, modalidad }) {
  validarDatosCita({ motivo, telefonoContacto, modalidad });
  if (!esUuid(reservaId)) throw new HttpError(410, 'Su reserva temporal expiró. Seleccione nuevamente un horario.');

  // La dirección del consultorio viene del perfil del médico (MS1). Se consulta antes de abrir la transacción.
  const previa = await BloqueHorario.findOne({ where: { id: reservaId, pacienteId } });
  const medico = previa ? await medicoActivo(previa.medicoId) : null;

  let cita;
  try {
    cita = await sequelize.transaction(async (transaction) => {
      const reserva = await BloqueHorario.findOne({
        where: { id: reservaId, pacienteId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!reserva || reserva.expiraEn <= new Date()) {
        if (reserva) await reserva.destroy({ transaction });
        throw new HttpError(410, 'Su reserva temporal expiró. Seleccione nuevamente un horario.');
      }

      const bloque = await validarTurno(reserva.medicoId, reserva.inicio, transaction);
      if (!modalidadPermitida(bloque.modalidad, modalidad)) {
        throw new HttpError(400, `Este horario solo admite atención ${bloque.modalidad}`);
      }
      await verificarSinCrucePaciente(pacienteId, bloque.inicio, bloque.fin, { transaction });

      const nueva = await Cita.create(
        {
          pacienteId,
          medicoId: reserva.medicoId,
          inicio: bloque.inicio,
          fin: bloque.fin,
          motivo: String(motivo).trim(),
          telefonoContacto: String(telefonoContacto),
          modalidad,
          direccion: modalidad === 'presencial' ? medico?.perfil?.direccionConsultorio ?? null : null,
          enlaceVideollamada: modalidad === 'virtual' ? `https://meet.jit.si/CitasMed-${crypto.randomUUID()}` : null,
          programadaEn: new Date(),
        },
        { transaction }
      );
      await reserva.destroy({ transaction });
      return nueva;
    });
  } catch (err) {
    if (err instanceof UniqueConstraintError) throw new HttpError(409, MSG_OCUPADO);
    throw err;
  }

  notificarCita(cita, 'confirmacion');
  return obtenerCita(cita.id);
}

const conCancelacion = [{ model: CitaCancelada, as: 'cancelacion' }];

async function obtenerCita(id) {
  const cita = await Cita.findByPk(id, { include: conCancelacion });
  return cita ? (await citasPublicas([cita]))[0] : null;
}

// Citas del usuario autenticado (como paciente o como médico).
async function misCitas(usuario, { estado, desde } = {}) {
  const where = usuario.rol === 'medico' ? { medicoId: usuario.id } : { pacienteId: usuario.id };
  if (estado) where.estado = estado;
  if (desde === 'hoy') where.inicio = { [Op.gte]: tiempo.instante(tiempo.hoyLocal(), '00:00') };
  const citas = await Cita.findAll({
    where,
    include: conCancelacion,
    order: [['inicio', estado === 'agendada' ? 'ASC' : 'DESC']],
  });
  return citasPublicas(citas);
}

/**
 * Reprograma una cita agendada a otro turno libre del mismo médico y deja el registro en
 * reagendamiento. La usa el agente conversacional (RF-011) y puede reutilizarse desde la interfaz.
 */
async function reagendarCita(pacienteId, citaId, nuevoInicio, { conversacionId = null } = {}) {
  const config = await AgenteIA.obtener();
  const destino = aFecha(nuevoInicio);
  let cita;
  let anterior;

  try {
    await sequelize.transaction(async (transaction) => {
      cita = await Cita.findOne({ where: { id: citaId, pacienteId }, transaction, lock: transaction.LOCK.UPDATE });
      if (!cita) throw new HttpError(404, 'Cita no encontrada');
      if (cita.estado !== 'agendada') throw new HttpError(400, 'Solo se pueden reprogramar citas agendadas');
      if (cita.inicio.getTime() - Date.now() < config.horasMinimasAntelacion * 3600000) {
        throw new HttpError(400, `Las citas solo pueden reprogramarse con al menos ${config.horasMinimasAntelacion} horas de antelación`);
      }
      if (cita.inicio.getTime() === destino.getTime()) throw new HttpError(400, 'La nueva fecha es igual a la actual');

      const bloque = await validarTurno(cita.medicoId, destino, transaction);
      if (!modalidadPermitida(bloque.modalidad, cita.modalidad)) {
        throw new HttpError(400, `El nuevo horario solo admite atención ${bloque.modalidad}`);
      }
      const apartada = await BloqueHorario.count({
        where: { medicoId: cita.medicoId, inicio: destino, expiraEn: { [Op.gt]: new Date() }, pacienteId: { [Op.ne]: pacienteId } },
        transaction,
      });
      if (apartada) throw new HttpError(409, MSG_OCUPADO);
      await verificarSinCrucePaciente(pacienteId, bloque.inicio, bloque.fin, { excluirCitaId: cita.id, transaction });

      anterior = cita.inicio;
      await cita.update({ inicio: bloque.inicio, fin: bloque.fin, programadaEn: new Date(), recordatorioEnviado: false }, { transaction });
      await Reagendamiento.create(
        { citaId: cita.id, conversacionId, inicioAnterior: anterior, inicioNuevo: bloque.inicio, estado: 'aplicado' },
        { transaction }
      );
    });
  } catch (err) {
    if (err instanceof UniqueConstraintError) throw new HttpError(409, MSG_OCUPADO);
    throw err;
  }

  notificarCita(cita, 'reagendamiento', { anterior });
  return obtenerCita(citaId);
}

/**
 * RF-009: cancela una cita agendada, registra el detalle en cita_cancelada, libera el turno
 * y avisa a Notificaciones (MS3). Puede cancelarla el paciente o el médico propietario.
 */
async function cancelarCita(usuario, citaId, { motivo } = {}) {
  const id = Number(citaId);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Identificador de cita inválido');

  const errorMotivo = validarMotivoCancelacion(motivo);
  if (errorMotivo) throw new HttpError(400, 'Revise los datos de cancelación', { motivo: errorMotivo });

  const config = await AgenteIA.obtener();
  const motivoLimpio = String(motivo).trim();
  const where = usuario.rol === 'medico' ? { id, medicoId: usuario.id } : { id, pacienteId: usuario.id };

  await sequelize.transaction(async (transaction) => {
    const cita = await Cita.findOne({ where, transaction, lock: transaction.LOCK.UPDATE });
    if (!cita) throw new HttpError(404, 'Cita no encontrada');

    const error = validarCancelacion(cita, motivoLimpio, new Date(), {
      horasMinimasAntelacion: config.horasMinimasAntelacion,
      rol: usuario.rol,
    });
    if (error) {
      throw new HttpError(400, error.mensaje, error.campo ? { [error.campo]: error.mensaje } : undefined);
    }

    await cita.update({ estado: 'cancelada' }, { transaction });
    await CitaCancelada.create(
      { citaId: cita.id, motivo: motivoLimpio, canceladaPor: usuario.rol },
      { transaction }
    );
  });

  const actualizada = await Cita.findByPk(id, { include: conCancelacion });
  notificarCita(actualizada, 'cancelacion');
  return (await citasPublicas([actualizada]))[0];
}

/**
 * RF-005: registra la asistencia del paciente (atendida o inasistencia) en una cita
 * propia del médico programada para el día actual, con observaciones opcionales.
 */
async function registrarAsistencia(medicoId, citaId, { estado, observaciones } = {}) {
  const id = Number(citaId);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Identificador de cita inválido');

  const errorDatos = validarDatosAsistencia({ estado, observaciones });
  if (errorDatos) throw new HttpError(400, errorDatos.mensaje, { [errorDatos.campo]: errorDatos.mensaje });

  const obs = observaciones !== undefined && observaciones !== null ? String(observaciones).trim() || null : null;

  await sequelize.transaction(async (transaction) => {
    const cita = await Cita.findOne({ where: { id, medicoId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!cita) throw new HttpError(404, 'Cita no encontrada');

    const error = validarAsistencia(cita, { estado, observaciones }, new Date());
    if (error) {
      throw new HttpError(400, error.mensaje, error.campo ? { [error.campo]: error.mensaje } : undefined);
    }

    await cita.update({ estado, observaciones: obs }, { transaction });
  });

  return obtenerCita(id);
}

// RF-013: conteo de citas futuras agendadas por paciente y por médico (ruta interna).
async function contarAgendadasFuturas() {
  const ahora = new Date();
  const citas = await Cita.findAll({
    attributes: ['pacienteId', 'medicoId'],
    where: { estado: 'agendada', inicio: { [Op.gt]: ahora } },
    raw: true,
  });
  const paciente = {};
  const medico = {};
  for (const c of citas) {
    paciente[c.pacienteId] = (paciente[c.pacienteId] || 0) + 1;
    medico[c.medicoId] = (medico[c.medicoId] || 0) + 1;
  }
  return { paciente, medico };
}

// RF-013: cancela automáticamente las citas futuras de una cuenta dada de baja y notifica a los afectados.
async function cancelarCitasPorBaja({ usuarioId, rol, motivo } = {}) {
  const id = Number(usuarioId);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Identificador de usuario inválido');
  if (!['paciente', 'medico'].includes(rol)) return { canceladas: 0 };

  const motivoTexto = `Cuenta dada de baja por el administrador${motivo ? `: ${String(motivo).trim()}` : ''}`.slice(0, 500);
  const campo = rol === 'medico' ? 'medicoId' : 'pacienteId';
  const ahora = new Date();

  const idsCanceladas = await sequelize.transaction(async (transaction) => {
    const pendientes = await Cita.findAll({
      where: { [campo]: id, estado: 'agendada', inicio: { [Op.gt]: ahora } },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    await BloqueHorario.destroy({ where: { [campo]: id }, transaction });

    for (const cita of pendientes) {
      await cita.update({ estado: 'cancelada' }, { transaction });
      await CitaCancelada.create(
        { citaId: cita.id, motivo: motivoTexto, canceladaPor: rol },
        { transaction }
      );
    }
    return pendientes.map((c) => c.id);
  });

  if (idsCanceladas.length) {
    const actualizadas = await Cita.findAll({ where: { id: { [Op.in]: idsCanceladas } }, include: conCancelacion });
    for (const cita of actualizadas) {
      notificarCita(cita, 'cancelacion');
    }
  }

  return { canceladas: idsCanceladas.length };
}

module.exports = {
  crearReserva,
  liberarReserva,
  confirmarCita,
  obtenerCita,
  misCitas,
  reagendarCita,
  cancelarCita,
  registrarAsistencia,
  contarAgendadasFuturas,
  cancelarCitasPorBaja,
  limpiarReservasVencidas,
  MSG_OCUPADO,
};
