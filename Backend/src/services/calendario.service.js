const { Op } = require('sequelize');
const env = require('../config/env');
const { sequelize, Usuario, PerfilMedico, HorarioMedico, Cita, ReservaTemporal } = require('../models');
const HttpError = require('../utils/httpError');
const { generarBloques, validarConfiguracion } = require('../utils/agenda');
const t = require('../utils/tiempo');

const MAX_DIAS_CONSULTA = 62;

async function obtenerMedicoActivo(medicoId) {
  const medico = await Usuario.findOne({
    where: { id: medicoId, rol: 'medico', estado: 'activa' },
    include: [{ model: PerfilMedico, as: 'perfilMedico' }],
  });
  if (!medico) throw new HttpError(404, 'Médico no encontrado o no disponible');
  return medico;
}

async function horariosPorDia(medicoId, transaction) {
  const filas = await HorarioMedico.findAll({ where: { medicoId }, transaction });
  return new Map(filas.map((h) => [h.diaSemana, h.toPublic()]));
}

/**
 * Devuelve el bloque del calendario que empieza exactamente en `inicio`, o null si ese
 * instante no corresponde a un turno de la jornada del médico.
 */
async function bloqueEn(medicoId, inicio, transaction) {
  const { fecha, hora, diaSemana } = t.partesLocales(inicio);
  const dia = (await horariosPorDia(medicoId, transaction)).get(diaSemana);
  if (!dia) return null;
  const bloque = generarBloques(dia).find((b) => b.inicio === hora);
  return bloque ? { ...bloque, fecha, inicio: t.instante(fecha, bloque.inicio), fin: t.instante(fecha, bloque.fin) } : null;
}

function validarRango(desde, hasta) {
  if (!t.esFecha(desde) || !t.esFecha(hasta)) throw new HttpError(400, 'Las fechas deben tener el formato YYYY-MM-DD');
  if (hasta < desde) throw new HttpError(400, 'La fecha final debe ser posterior a la inicial');
  if (t.rangoFechas(desde, hasta).length > MAX_DIAS_CONSULTA) {
    throw new HttpError(400, `El rango no puede superar ${MAX_DIAS_CONSULTA} días`);
  }
}

// Citas activas y reservas vigentes del médico en el rango, indexadas por instante de inicio.
async function ocupacion(medicoId, desde, hasta) {
  const rango = { [Op.gte]: t.instante(desde, '00:00'), [Op.lt]: t.instante(t.sumarDias(hasta, 1), '00:00') };
  const [citas, reservas] = await Promise.all([
    Cita.findAll({
      where: { medicoId, estado: 'agendada', inicio: rango },
      include: [{ model: Usuario, as: 'paciente', attributes: ['id', 'nombres', 'telefono'] }],
    }),
    ReservaTemporal.findAll({ where: { medicoId, inicio: rango, expiraEn: { [Op.gt]: new Date() } } }),
  ]);
  return {
    citas: new Map(citas.map((c) => [c.inicio.getTime(), c])),
    reservas: new Map(reservas.map((r) => [r.inicio.getTime(), r])),
  };
}

/**
 * RF-002 / RF-015: horarios libres de un médico para que un paciente reserve.
 * Excluye turnos pasados, ocupados por una cita o apartados temporalmente por otro paciente.
 */
async function disponibilidad(medicoId, desde, hasta) {
  validarRango(desde, hasta);
  await obtenerMedicoActivo(medicoId);
  const hoy = t.hoyLocal();
  const inicioReal = desde < hoy ? hoy : desde;
  if (hasta < inicioReal) return [];

  const [dias, { citas, reservas }] = await Promise.all([horariosPorDia(medicoId), ocupacion(medicoId, inicioReal, hasta)]);
  const limite = Date.now() + env.margenReservaMin * 60000;

  return t.rangoFechas(inicioReal, hasta).map((fecha) => {
    const dia = dias.get(t.diaSemana(fecha));
    const bloques = dia
      ? generarBloques(dia)
          .map((b) => ({ ...b, instante: t.instante(fecha, b.inicio) }))
          .filter((b) => b.instante.getTime() > limite && !citas.has(b.instante.getTime()) && !reservas.has(b.instante.getTime()))
          .map((b) => ({ inicio: b.instante.toISOString(), hora: b.inicio, horaFin: b.fin, modalidad: b.modalidad }))
      : [];
    return { fecha, diaSemana: t.diaSemana(fecha), bloques };
  });
}

/**
 * RF-004: vista del calendario para el propio médico, con el estado de cada bloque
 * (libre, reservado temporalmente u ocupado por una cita).
 */
async function vistaMedico(medicoId, desde, hasta) {
  validarRango(desde, hasta);
  const [dias, { citas, reservas }] = await Promise.all([horariosPorDia(medicoId), ocupacion(medicoId, desde, hasta)]);

  return t.rangoFechas(desde, hasta).map((fecha) => {
    const dia = dias.get(t.diaSemana(fecha));
    const bloques = (dia ? generarBloques(dia) : []).map((b) => {
      const clave = t.instante(fecha, b.inicio).getTime();
      const cita = citas.get(clave);
      return {
        hora: b.inicio,
        horaFin: b.fin,
        modalidad: b.modalidad,
        estado: cita ? 'ocupado' : reservas.has(clave) ? 'reservado' : 'libre',
        cita: cita ? cita.toPublic() : null,
      };
    });
    return { fecha, diaSemana: t.diaSemana(fecha), atiende: Boolean(dia), bloques };
  });
}

async function obtenerConfiguracion(medicoId) {
  const filas = await HorarioMedico.findAll({ where: { medicoId }, order: [['diaSemana', 'ASC']] });
  return filas.map((h) => h.toPublic());
}

/**
 * RF-004 pasos 4-6: guarda la jornada semanal. Si quedan citas agendadas futuras fuera de
 * los nuevos bloques, rechaza el cambio y las lista (excepción 3.2).
 */
async function guardarConfiguracion(medicoId, entrada) {
  const perfil = await PerfilMedico.findOne({ where: { usuarioId: medicoId } });
  const { dias, errores } = validarConfiguracion(entrada, perfil?.modalidad);
  if (Object.keys(errores).length) throw new HttpError(400, 'La configuración del horario no es válida', errores);

  const nuevos = new Map(dias.map((d) => [d.diaSemana, new Set(generarBloques(d).map((b) => b.inicio))]));

  return sequelize.transaction(async (transaction) => {
    const futuras = await Cita.findAll({
      where: { medicoId, estado: 'agendada', inicio: { [Op.gt]: new Date() } },
      include: [{ model: Usuario, as: 'paciente', attributes: ['id', 'nombres', 'telefono'] }],
      order: [['inicio', 'ASC']],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const afectadas = futuras.filter((c) => {
      const { hora, diaSemana } = t.partesLocales(c.inicio);
      return !nuevos.get(diaSemana)?.has(hora);
    });
    if (afectadas.length) {
      throw new HttpError(409, 'Hay citas agendadas que quedarían fuera del nuevo horario. Reubíquelas antes de modificar la jornada.', {
        citas: afectadas.map((c) => c.toPublic()),
      });
    }

    await HorarioMedico.destroy({ where: { medicoId }, transaction });
    await HorarioMedico.bulkCreate(dias.map((d) => ({ ...d, medicoId })), { transaction });
    return dias.map((d) => ({ ...d, totalBloques: nuevos.get(d.diaSemana).size }));
  });
}

async function listarMedicos() {
  const medicos = await Usuario.findAll({
    where: { rol: 'medico', estado: 'activa' },
    attributes: ['id', 'nombres'],
    include: [
      { model: PerfilMedico, as: 'perfilMedico', attributes: ['nombreConsultorio', 'direccionConsultorio', 'modalidad'] },
      { model: HorarioMedico, as: 'horarios', attributes: ['diaSemana'], required: true },
    ],
    order: [['nombres', 'ASC']],
  });
  return medicos.map((m) => ({
    id: m.id,
    nombres: m.nombres,
    consultorio: m.perfilMedico?.nombreConsultorio ?? null,
    direccion: m.perfilMedico?.direccionConsultorio ?? null,
    modalidad: m.perfilMedico?.modalidad ?? 'presencial',
    diasAtencion: [...new Set(m.horarios.map((h) => h.diaSemana))].sort(),
  }));
}

module.exports = {
  obtenerMedicoActivo,
  bloqueEn,
  disponibilidad,
  vistaMedico,
  obtenerConfiguracion,
  guardarConfiguracion,
  listarMedicos,
};
