// Datos iniciales de todo el sistema: npm run seed
// 1. MS1: roles, administrador y médico demo.  2. MS2: configuración del agente y horario del médico demo.
// Crea los esquemas y tablas si no existen. Es idempotente: se puede ejecutar varias veces.
const { sembrarUsuarios } = require('../usuarios/src/seed');
const { sembrarCitas } = require('../citas/src/seed');
const usuariosDb = require('../usuarios/src/db');
const citasDb = require('../citas/src/db');
const notificacionesDb = require('../notificaciones/src/db');
require('../notificaciones/src/models/Notificacion');

async function main() {
  const { medicoDemoId } = await sembrarUsuarios();
  await sembrarCitas({ medicoDemoId });
  await notificacionesDb.prepararEsquema();
  console.log('[notificaciones] Esquema listo');
}

main()
  .then(() => console.log('Datos iniciales listos'))
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => Promise.all([usuariosDb, citasDb, notificacionesDb].map((db) => db.close())));
