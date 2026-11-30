const TITULOS = /^(dr|dra|lic|ing)\.?$/i;

// "Dra. Patricia Benítez" -> "PB"
export function iniciales(nombre = '') {
  return nombre
    .split(/\s+/)
    .filter((p) => p && !TITULOS.test(p))
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

// "2026-11-28" -> "28 nov 2026"
export function fecha(iso) {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('es-EC', { day: '2-digit', month: 'short', year: 'numeric' }).replace('.', '');
}

export const ROLES = { paciente: 'Paciente', medico: 'Médico', admin: 'Administrador' };
