const crypto = require('crypto');
const { Op, UniqueConstraintError } = require('sequelize');
const env = require('../config/env');
const { sequelize, Usuario, PerfilMedico, Cita, ReservaTemporal, ConfigAgente } = require('../models');
const HttpError = require('../utils/httpError');
const { modalidadPermitida } = require('../utils/agenda');
const { instante, hoyLocal } = require('../utils/tiempo');
const { bloqueEn, obtenerMedicoActivo } = require('./calendario.service');
const { notificarCita } = require('./notificaciones.service');

const MSG_OCUPADO = 'Este horario acaba de ser apartado por otro paciente. Por favor seleccione otro.';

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

const limpiarReservasVencidas = () => ReservaTemporal.destroy({ where: { expiraEn: { [Op.lte]: new Date() } } });

/**
 * RF-015: bloqueo preventivo. Aparta el turno durante `minutosReserva` mientras el paciente
 * completa el formulario. El índice único (medico_id, inicio) garantiza que solo un paciente
 * lo consiga aunque dos peticiones lleguen al mismo tiempo.
 */
async function crearReserva(pacienteId, { medicoId, inicio }) {
  medicoId = Number(medicoId);
  await obtenerMedicoActivo(medicoId);
  const instante = aFecha(inicio);
  const bloque = await validarTurno(medicoId, instante);

  try {
    return await sequelize.transaction(async (transaction) => {
      // Un paciente solo sostiene una reserva a la vez; las vencidas se liberan.
      await ReservaTemporal.destroy({
        where: { [Op.or]: [{ pacienteId }, { medicoId, inicio: instante, expiraEn: { [Op.lte]: new Date() } }] },
        transaction,
      });
      const ocupada = await Cita.count({ where: { medicoId, inicio: instante, estado: 'agendada' }, transaction });
      if (ocupada) throw new HttpError(409, MSG_OCUPADO);

      const reserva = await ReservaTemporal.create(
        { medicoId, pacienteId, inicio: instante, expiraEn: new Date(Date.now() + env.minutosReserva * 60000) },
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
  await ReservaTemporal.destroy({ where: { id: reservaId, pacienteId } });
}

function validarDatosCita({ motivo, telefonoContacto, modalidad }) {
  const errores = {};
  if (!motivo || String(motivo).trim().length < 5) errores.motivo = 'Describa el motivo de la consulta (mínimo 5 caracteres)';
  else if (String(motivo).length > 500) errores.motivo = 'El motivo no puede superar 500 caracteres';
  if (!/^\d{7,10}$/.test(String(telefonoContacto || ''))) errores.telefonoContacto = 'Teléfono de contacto inválido';
  if (!['presencial', 'virtual'].includes(modalidad)) errores.modalidad = 'Seleccione modalidad presencial o virtual';
  if (Object.keys(errores).length) throw new HttpError(400, 'Revise los datos de la cita', errores);
}

/**
 * RF-002 pasos 5-8: confirma la cita sobre una reserva vigente. Todo ocurre en una transacción
 * con la reserva bloqueada (SELECT ... FOR UPDATE); el índice parcial `citas_turno_unico`
 * es la última barrera contra el doble agendamiento.
 */
async function confirmarCita(pacienteId, { reservaId, motivo, telefonoContacto, modalidad }) {
  validarDatosCita({ motivo, telefonoContacto, modalidad });

  let cita;
  try {
    cita = await sequelize.transaction(async (transaction) => {
      const reserva = await ReservaTemporal.findOne({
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
      const perfil = await PerfilMedico.findOne({ where: { usuarioId: reserva.medicoId }, transaction });

      const nueva = await Cita.create(
        {
          pacienteId,
          medicoId: reserva.medicoId,
          inicio: bloque.inicio,
          fin: bloque.fin,
          motivo: String(motivo).trim(),
          telefonoContacto: String(telefonoContacto),
          modalidad,
          direccion: modalidad === 'presencial' ? perfil?.direccionConsultorio ?? null : null,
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

  notificarCita(cita.id, 'confirmacion');
  return obtenerCita(cita.id);
}

function obtenerCita(id) {
  return Cita.findByPk(id, {
    include: [
      { model: Usuario, as: 'paciente', attributes: ['id', 'nombres', 'telefono'] },
      { model: Usuario, as: 'medico', attributes: ['id', 'nombres'] },
    ],
  }).then((c) => c?.toPublic());
}

// Citas del usuario autenticado (como paciente o como médico).
async function misCitas(usuario, { estado, desde } = {}) {
  const where = usuario.rol === 'medico' ? { medicoId: usuario.id } : { pacienteId: usuario.id };
  if (estado) where.estado = estado;
  if (desde === 'hoy') where.inicio = { [Op.gte]: instante(hoyLocal(), '00:00') };
  const citas = await Cita.findAll({
    where,
    include: [
      { model: Usuario, as: 'paciente', attributes: ['id', 'nombres', 'telefono'] },
      { model: Usuario, as: 'medico', attributes: ['id', 'nombres'] },
    ],
    order: [['inicio', estado === 'agendada' ? 'ASC' : 'DESC']],
  });
  return citas.map((c) => c.toPublic());
}

/**
 * Reprograma una cita agendada a otro turno libre del mismo médico. La usa el agente
 * conversacional (RF-011) y puede reutilizarse desde la interfaz.
 */
async function reagendarCita(pacienteId, citaId, nuevoInicio) {
  const config = await ConfigAgente.obtener();
  const destino = aFecha(nuevoInicio);
  let anterior;

  try {
    await sequelize.transaction(async (transaction) => {
      const cita = await Cita.findOne({ where: { id: citaId, pacienteId }, transaction, lock: transaction.LOCK.UPDATE });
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
      const apartada = await ReservaTemporal.count({
        where: { medicoId: cita.medicoId, inicio: destino, expiraEn: { [Op.gt]: new Date() }, pacienteId: { [Op.ne]: pacienteId } },
        transaction,
      });
      if (apartada) throw new HttpError(409, MSG_OCUPADO);

      anterior = cita.inicio;
      await cita.update(
        { inicio: bloque.inicio, fin: bloque.fin, programadaEn: new Date(), recordatorioEnviado: false },
        { transaction }
      );
    });
  } catch (err) {
    if (err instanceof UniqueConstraintError) throw new HttpError(409, MSG_OCUPADO);
    throw err;
  }

  notificarCita(citaId, 'reagendamiento', { anterior });
  return obtenerCita(citaId);
}

module.exports = {
  crearReserva,
  liberarReserva,
  confirmarCita,
  obtenerCita,
  misCitas,
  reagendarCita,
  limpiarReservasVencidas,
  MSG_OCUPADO,
};
