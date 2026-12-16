// Fechas como texto 'YYYY-MM-DD' (zona horaria del consultorio, Ecuador UTC-05:00).
// Se opera en UTC para que el resultado no dependa de la zona horaria del navegador.

export const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const OFFSET_MIN = -5 * 60;
const pad = (n) => String(n).padStart(2, '0');

export function hoyLocal() {
  const d = new Date(Date.now() + OFFSET_MIN * 60000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function sumarDias(fecha, n) {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const partes = (fecha) => {
  const d = new Date(`${fecha}T00:00:00Z`);
  return { dia: d.getUTCDate(), mes: d.getUTCMonth(), anio: d.getUTCFullYear(), semana: d.getUTCDay() };
};

// '2026-12-15' -> 'Martes 15 de diciembre'
export function fechaLarga(fecha) {
  const p = partes(fecha);
  return `${DIAS[p.semana]} ${p.dia} de ${MESES[p.mes]}`;
}

// '2026-12-15' -> { semana: 'Mar', dia: 15, mes: 'dic' }
export function fechaCorta(fecha) {
  const p = partes(fecha);
  return { semana: DIAS_CORTOS[p.semana], dia: p.dia, mes: MESES_CORTOS[p.mes] };
}

// segundos -> '04:59'
export const cuentaRegresiva = (seg) => `${pad(Math.floor(Math.max(seg, 0) / 60))}:${pad(Math.max(seg, 0) % 60)}`;

// ---- Bloques de atención (misma regla que Backend/citas/src/utils/agenda.js) ----
const aMinutos = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
const deMinutos = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
export const esHora = (h) => typeof h === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(h);

export function generarBloques(dia) {
  if (!esHora(dia.horaInicio) || !esHora(dia.horaFin)) return [];
  const dur = Number(dia.duracionMin);
  const desc = Number(dia.descansoMin) || 0;
  if (!dur || dur < 1) return [];
  const fin = aMinutos(dia.horaFin);
  const conAlmuerzo = dia.almuerzoInicio && dia.almuerzoFin && esHora(dia.almuerzoInicio) && esHora(dia.almuerzoFin);
  const almIni = conAlmuerzo ? aMinutos(dia.almuerzoInicio) : null;
  const almFin = conAlmuerzo ? aMinutos(dia.almuerzoFin) : null;

  const bloques = [];
  let t = aMinutos(dia.horaInicio);
  while (t + dur <= fin && bloques.length < 200) {
    if (almIni !== null && t < almFin && t + dur > almIni) {
      t = almFin;
      continue;
    }
    bloques.push({ inicio: deMinutos(t), fin: deMinutos(t + dur) });
    t += dur + desc;
  }
  return bloques;
}
