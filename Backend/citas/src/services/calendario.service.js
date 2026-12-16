const { Op } = require('sequelize');
const { HttpError, tiempo: t } = require('@citasmed/compartido');
const env = require('../config');
const { sequelize, HorarioLaboral, Cita, BloqueHorario } = require('../models');
const { generarBloques, validarConfiguracion } = require('../utils/agenda');
const { usuarios, personasDe, medicoActivo } = require('./personas');

const MAX_DIAS_CONSULTA = 62;

async function horariosPorDia(medicoId, transaction) {
  const filas = await HorarioLaboral.findAll({ where: { medicoId }, transaction });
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
    Cita.findAll({ where: { medicoId, estado: { [Op.in]: ['agendada', 'atendida', 'inasistencia'] }, inicio: rango } }),
    BloqueHorario.findAll({ where: { medicoId, inicio: rango, expiraEn: { [Op.gt]: new Date() } } }),
  ]);
  return {
    lista: citas,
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
  await medicoActivo(medicoId);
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
  const [dias, { lista, citas, reservas }] = await Promise.all([horariosPorDia(medicoId), ocupacion(medicoId, desde, hasta)]);
  const personas = lista.length ? await personasDe(lista) : new Map();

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
        cita: cita ? cita.toPublic(personas) : null,
      };
    });
    return { fecha, diaSemana: t.diaSemana(fecha), atiende: Boolean(dia), bloques };
  });
}

async function obtenerConfiguracion(medicoId) {
  const filas = await HorarioLaboral.findAll({ where: { medicoId }, order: [['diaSemana', 'ASC']] });
  return filas.map((h) => h.toPublic());
}

/**
 * RF-004 pasos 4-6: guarda la jornada semanal. Si quedan citas agendadas futuras fuera de
 * los nuevos bloques, rechaza el cambio y las lista (excepción 3.2).
 */
async function guardarConfiguracion(medicoId, entrada) {
  const medico = await usuarios.obtener(medicoId);
  const { dias, errores } = validarConfiguracion(entrada, medico?.perfil?.modalidad);
  if (Object.keys(errores).length) throw new HttpError(400, 'La configuración del horario no es válida', errores);

  const nuevos = new Map(dias.map((d) => [d.diaSemana, new Set(generarBloques(d).map((b) => b.inicio))]));

  const afectadas = await sequelize.transaction(async (transaction) => {
    const futuras = await Cita.findAll({
      where: { medicoId, estado: 'agendada', inicio: { [Op.gt]: new Date() } },
      order: [['inicio', 'ASC']],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const fuera = futuras.filter((c) => {
      const { hora, diaSemana } = t.partesLocales(c.inicio);
      return !nuevos.get(diaSemana)?.has(hora);
    });
    if (fuera.length) return fuera; // se informa fuera de la transacción

    await HorarioLaboral.destroy({ where: { medicoId }, transaction });
    await HorarioLaboral.bulkCreate(dias.map((d) => HorarioLaboral.desdeApi(medicoId, d)), { transaction });
    return [];
  });

  if (afectadas.length) {
    const personas = await personasDe(afectadas);
    throw new HttpError(409, 'Hay citas agendadas que quedarían fuera del nuevo horario. Reubíquelas antes de modificar la jornada.', {
      citas: afectadas.map((c) => c.toPublic(personas)),
    });
  }
  return dias.map((d) => ({ ...d, totalBloques: nuevos.get(d.diaSemana).size }));
}

// RF-002: médicos activos que ya configuraron su horario.
async function listarMedicos() {
  const filas = await HorarioLaboral.findAll({ attributes: ['medicoId', 'diaSemana'] });
  const dias = new Map();
  for (const { medicoId, diaSemana } of filas) {
    if (!dias.has(medicoId)) dias.set(medicoId, new Set());
    dias.get(medicoId).add(diaSemana);
  }
  if (!dias.size) return [];

  const medicos = await usuarios.listarMedicos({ activos: true, ids: [...dias.keys()] });
  return medicos.map((m) => ({
    id: m.id,
    nombres: m.nombres,
    consultorio: m.perfil?.nombreConsultorio ?? null,
    direccion: m.perfil?.direccionConsultorio ?? null,
    modalidad: m.perfil?.modalidad ?? 'presencial',
    diasAtencion: [...dias.get(m.id)].sort(),
  }));
}

module.exports = {
  bloqueEn,
  disponibilidad,
  vistaMedico,
  obtenerConfiguracion,
  guardarConfiguracion,
  listarMedicos,
};
