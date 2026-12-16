// Manejo de fechas en la zona horaria del consultorio (por defecto Ecuador, UTC-05:00).
// Las fechas se manejan como 'YYYY-MM-DD' y las horas como 'HH:MM'.
const OFFSET = process.env.TZ_OFFSET || '-05:00';

const OFFSET_MIN = (() => {
  const m = OFFSET.match(/^([+-])(\d{2}):(\d{2})$/);
  if (!m) throw new Error(`TZ_OFFSET inválido: ${OFFSET}`);
  return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
})();

const pad = (n) => String(n).padStart(2, '0');

const esHora = (h) => typeof h === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(h);
const esFecha = (f) => typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f) && !Number.isNaN(Date.parse(`${f}T00:00:00Z`));

const aMinutos = (hora) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
const deMinutos = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

// '2026-12-15' + '08:30' -> Date (instante absoluto)
const instante = (fecha, hora) => new Date(`${fecha}T${hora}:00${OFFSET}`);

// Date -> { fecha, hora, diaSemana } en la hora local del consultorio
function partesLocales(date) {
  const d = new Date(date.getTime() + OFFSET_MIN * 60000);
  return {
    fecha: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
    hora: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`,
    diaSemana: d.getUTCDay(),
  };
}

const hoyLocal = () => partesLocales(new Date()).fecha;
const diaSemana = (fecha) => new Date(`${fecha}T00:00:00Z`).getUTCDay();

function sumarDias(fecha, n) {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function rangoFechas(desde, hasta) {
  const fechas = [];
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) fechas.push(f);
  return fechas;
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// Date -> "martes 15 de diciembre de 2026, 08:30"
function formatoLargo(date) {
  const { fecha, hora, diaSemana: dia } = partesLocales(date);
  const [a, m, d] = fecha.split('-').map(Number);
  return `${DIAS[dia]} ${d} de ${MESES[m - 1]} de ${a}, ${hora}`;
}

module.exports = {
  OFFSET,
  esHora,
  esFecha,
  aMinutos,
  deMinutos,
  instante,
  partesLocales,
  hoyLocal,
  diaSemana,
  sumarDias,
  rangoFechas,
  formatoLargo,
};
