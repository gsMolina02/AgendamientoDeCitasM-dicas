// Tabla de enrutamiento del gateway: prefijo público -> microservicio que lo atiende.
// Las rutas /internal de los servicios nunca se exponen.
const RUTAS = [
  { prefijo: '/api/auth', servicio: 'usuarios' }, // RF-001, RF-008 (RF-003, RF-014 pendientes)
  { prefijo: '/api/admin/usuarios', servicio: 'usuarios' }, // RF-013 (pendiente)
  { prefijo: '/api/admin/medicos', servicio: 'usuarios' }, // RF-006 (pendiente)
  { prefijo: '/api/medicos', servicio: 'citas' }, // RF-002
  { prefijo: '/api/calendario', servicio: 'citas' }, // RF-004
  { prefijo: '/api/citas', servicio: 'citas' }, // RF-002, RF-015 (RF-005, RF-009 pendientes)
  { prefijo: '/api/agente', servicio: 'citas' }, // RF-011
  { prefijo: '/api/reportes', servicio: 'citas' }, // RF-007 (pendiente)
  { prefijo: '/api/admin/agente', servicio: 'citas' }, // RF-012 (pendiente)
  { prefijo: '/api/notificaciones', servicio: 'notificaciones' }, // RF-010 bitácora
];

// ¿Qué servicio atiende esta ruta? Coincide el prefijo completo o seguido de '/' o '?'.
function servicioPara(ruta) {
  const r = RUTAS.find(({ prefijo }) => ruta === prefijo || ruta.startsWith(`${prefijo}/`) || ruta.startsWith(`${prefijo}?`));
  return r ? r.servicio : null;
}

module.exports = { RUTAS, servicioPara };
