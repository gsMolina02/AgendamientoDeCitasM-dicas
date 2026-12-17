// Reglas puras del calendario laboral (RF-004). No acceden a la base de datos.
const { esHora, aMinutos, deMinutos, partesLocales } = require('@citasmed/compartido').tiempo;

const MODALIDADES = ['presencial', 'virtual', 'mixta'];
const LIMITES = { duracion: [10, 120], descanso: [0, 60] };

const enRango = (n, [min, max]) => Number.isInteger(n) && n >= min && n <= max;

/**
 * Genera los bloques de atención de un día a partir de su configuración.
 * Los bloques que se cruzan con el almuerzo se omiten y la jornada continúa al terminar el receso.
 */
function generarBloques(dia) {
  const inicio = aMinutos(dia.horaInicio);
  const fin = aMinutos(dia.horaFin);
  const dur = dia.duracionMin;
  const desc = dia.descansoMin || 0;
  const almIni = dia.almuerzoInicio ? aMinutos(dia.almuerzoInicio) : null;
  const almFin = dia.almuerzoFin ? aMinutos(dia.almuerzoFin) : null;

  const bloques = [];
  let t = inicio;
  while (t + dur <= fin) {
    if (almIni !== null && t < almFin && t + dur > almIni) {
      t = almFin;
      continue;
    }
    bloques.push({ inicio: deMinutos(t), fin: deMinutos(t + dur), modalidad: dia.modalidad });
    t += dur + desc;
  }
  return bloques;
}

// Valida la configuración de un día (RF-004 paso 5 y excepción 3.1). Devuelve una lista de errores.
function validarDia(dia, modalidadPerfil) {
  const errores = [];
  if (!Number.isInteger(dia.diaSemana) || dia.diaSemana < 0 || dia.diaSemana > 6) errores.push('Día de la semana inválido');
  if (!esHora(dia.horaInicio) || !esHora(dia.horaFin)) {
    errores.push('Las horas deben tener el formato HH:MM');
    return errores;
  }
  if (aMinutos(dia.horaFin) <= aMinutos(dia.horaInicio)) {
    errores.push('La hora de fin debe ser mayor que la hora de inicio');
  }
  if (!enRango(dia.duracionMin, LIMITES.duracion)) errores.push('La duración por consulta debe estar entre 10 y 120 minutos');
  if (!enRango(dia.descansoMin ?? 0, LIMITES.descanso)) errores.push('El descanso entre citas debe estar entre 0 y 60 minutos');
  if (!MODALIDADES.includes(dia.modalidad)) errores.push('Modalidad inválida');
  else if (modalidadPerfil && modalidadPerfil !== 'mixta' && dia.modalidad !== modalidadPerfil) {
    errores.push(`Su perfil solo permite atención ${modalidadPerfil}`);
  }

  const tieneAlmuerzo = Boolean(dia.almuerzoInicio || dia.almuerzoFin);
  if (tieneAlmuerzo) {
    if (!esHora(dia.almuerzoInicio) || !esHora(dia.almuerzoFin)) {
      errores.push('Indique hora de inicio y fin del almuerzo');
    } else if (aMinutos(dia.almuerzoFin) <= aMinutos(dia.almuerzoInicio)) {
      errores.push('El fin del almuerzo debe ser mayor que su inicio');
    } else if (aMinutos(dia.almuerzoInicio) < aMinutos(dia.horaInicio) || aMinutos(dia.almuerzoFin) > aMinutos(dia.horaFin)) {
      errores.push('El almuerzo debe estar dentro de la jornada');
    }
  }

  if (errores.length === 0 && generarBloques(dia).length === 0) {
    errores.push('La jornada no alcanza para ninguna consulta');
  }
  return errores;
}

/**
 * Normaliza y valida la configuración semanal. Los días que no aparecen no tienen atención.
 * @returns {{ dias: object[], errores: Record<number|string, string[]> }}
 */
function validarConfiguracion(entrada, modalidadPerfil) {
  if (!Array.isArray(entrada) || entrada.length === 0) {
    return { dias: [], errores: { general: ['Seleccione al menos un día de atención'] } };
  }
  const errores = {};
  const vistos = new Set();
  const dias = entrada.map((d) => ({
    diaSemana: Number(d.diaSemana),
    horaInicio: d.horaInicio,
    horaFin: d.horaFin,
    duracionMin: Number(d.duracionMin),
    descansoMin: Number(d.descansoMin ?? 0),
    almuerzoInicio: d.almuerzoInicio || null,
    almuerzoFin: d.almuerzoFin || null,
    modalidad: d.modalidad,
  }));

  for (const dia of dias) {
    const lista = validarDia(dia, modalidadPerfil);
    if (vistos.has(dia.diaSemana)) lista.push('Día repetido');
    vistos.add(dia.diaSemana);
    if (lista.length) errores[dia.diaSemana] = [...(errores[dia.diaSemana] || []), ...lista];
  }
  return { dias, errores };
}

// ¿La modalidad pedida por el paciente es compatible con la del bloque?
const modalidadPermitida = (modalidadBloque, pedida) => modalidadBloque === 'mixta' || modalidadBloque === pedida;

// ¿Dos intervalos [inicioA, finA) y [inicioB, finB) se cruzan en el tiempo?
function haySolapamiento(inicioA, finA, inicioB, finB) {
  return new Date(inicioA).getTime() < new Date(finB).getTime() && new Date(finA).getTime() > new Date(inicioB).getTime();
}

// Reglas puras de cancelación de citas (RF-009 / RN-07).
function validarMotivoCancelacion(motivo) {
  const texto = String(motivo || '').trim();
  if (texto.length < 5) return 'Indique el motivo de la cancelación (mínimo 5 caracteres)';
  if (texto.length > 500) return 'El motivo no puede superar 500 caracteres';
  return null;
}

function validarCancelacion(cita, motivo, ahora = new Date(), { horasMinimasAntelacion = 0, rol = 'paciente' } = {}) {
  const errorMotivo = validarMotivoCancelacion(motivo);
  if (errorMotivo) return { campo: 'motivo', mensaje: errorMotivo };
  if (cita.estado !== 'agendada') return { mensaje: 'Solo se pueden cancelar citas agendadas' };
  const inicioMs = new Date(cita.inicio).getTime();
  if (inicioMs <= ahora.getTime()) {
    return { mensaje: 'No se puede cancelar una cita que ya inició o finalizó' };
  }
  if (rol !== 'medico' && horasMinimasAntelacion > 0 && inicioMs - ahora.getTime() < horasMinimasAntelacion * 3600000) {
    return { mensaje: `Las citas solo pueden cancelarse con al menos ${horasMinimasAntelacion} horas de antelación` };
  }
  return null;
}

// Reglas puras de asistencia (RF-005 / RN-09).
const ESTADOS_ASISTENCIA = ['atendida', 'inasistencia'];

function validarDatosAsistencia({ estado, observaciones } = {}) {
  if (!ESTADOS_ASISTENCIA.includes(estado)) {
    return { campo: 'estado', mensaje: 'Indique si la cita fue atendida o inasistencia' };
  }
  if (observaciones !== undefined && observaciones !== null && String(observaciones).trim().length > 1000) {
    return { campo: 'observaciones', mensaje: 'Las observaciones no pueden superar 1000 caracteres' };
  }
  return null;
}

function validarAsistencia(cita, datos, ahora = new Date()) {
  const errorDatos = validarDatosAsistencia(datos);
  if (errorDatos) return errorDatos;
  if (cita.estado !== 'agendada') return { mensaje: 'Solo se puede registrar asistencia en citas agendadas' };
  const inicio = new Date(cita.inicio);
  if (partesLocales(inicio).fecha !== partesLocales(ahora).fecha) {
    return { mensaje: 'Solo se puede registrar asistencia en citas programadas para hoy' };
  }
  if (inicio.getTime() > ahora.getTime()) {
    return { mensaje: 'Solo se puede registrar asistencia una vez iniciada la hora de la cita' };
  }
  return null;
}

module.exports = {
  MODALIDADES,
  ESTADOS_ASISTENCIA,
  generarBloques,
  validarDia,
  validarConfiguracion,
  modalidadPermitida,
  haySolapamiento,
  validarMotivoCancelacion,
  validarCancelacion,
  validarDatosAsistencia,
  validarAsistencia,
};
