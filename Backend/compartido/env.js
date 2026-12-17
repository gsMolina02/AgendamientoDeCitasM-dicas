// Variables de entorno comunes a todos los microservicios.
// En local se leen de Backend/.env; en Docker las inyecta docker-compose.
const path = require('path');

require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const env = {
  entorno: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL,
  dbSync: process.env.DB_SYNC === 'true',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  // Clave que se envían los servicios entre sí en las rutas /internal (nunca pasa por el gateway).
  servicioToken: process.env.SERVICIO_TOKEN,
  // Se leen al momento de usarse para que las pruebas puedan fijarlas después de cargar el módulo.
  urls: {
    get usuarios() {
      return process.env.USUARIOS_URL || 'http://localhost:4001';
    },
    get citas() {
      return process.env.CITAS_URL || 'http://localhost:4002';
    },
    get notificaciones() {
      return process.env.NOTIFICACIONES_URL || 'http://localhost:4003';
    },
    get reportes() {
      return process.env.REPORTES_URL || 'http://localhost:4004';
    },
  },
};

// Comprueba al arrancar que el servicio tiene lo que necesita.
function requerir(...claves) {
  const faltan = claves.filter((c) => !env[c]);
  if (faltan.length) {
    const nombres = { databaseUrl: 'DATABASE_URL', jwtSecret: 'JWT_SECRET', servicioToken: 'SERVICIO_TOKEN' };
    throw new Error(`Faltan variables de entorno: ${faltan.map((c) => nombres[c] || c).join(', ')}`);
  }
}

module.exports = { env, requerir };
