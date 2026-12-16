const { crearUsuariosRemotos, HttpError } = require('@citasmed/compartido');

// Datos de pacientes y médicos: pertenecen a MS1 y se consultan por HTTP (con caché de 30 s).
const usuarios = crearUsuariosRemotos();

// Map id -> usuario con todos los pacientes y médicos de las citas.
const personasDe = (citas) => usuarios.obtenerVarios(citas.flatMap((c) => [c.pacienteId, c.medicoId]));

// Citas en formato de la API, con los nombres de paciente y médico.
async function citasPublicas(citas) {
  if (!citas.length) return [];
  const personas = await personasDe(citas);
  return citas.map((c) => c.toPublic(personas));
}

const esMedicoActivo = (u) => u?.rol === 'medico' && u.estado === 'activa' && u.perfil?.estadoSolicitud === 'aprobada';

// Médico con cuenta activa y solicitud aprobada, con su perfil profesional.
async function medicoActivo(medicoId) {
  const medico = Number.isInteger(medicoId) && medicoId > 0 ? await usuarios.obtener(medicoId) : null;
  if (!esMedicoActivo(medico)) throw new HttpError(404, 'Médico no encontrado o no disponible');
  return medico;
}

module.exports = { usuarios, personasDe, citasPublicas, medicoActivo };
