const jwt = require('jsonwebtoken');
const { env } = require('./env');
const HttpError = require('./httpError');

const firmarToken = (usuario) => jwt.sign({ sub: usuario.id, rol: usuario.rol }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
const verificarToken = (token) => jwt.verify(token, env.jwtSecret);

/**
 * Middleware de autenticación. Cada microservicio valida el JWT por su cuenta (misma clave) y
 * luego confirma que la cuenta siga activa con `buscarUsuario(id)`: en Usuarios consulta su base
 * de datos y en los demás servicios le pregunta al servicio de Usuarios. Así una baja (RF-013)
 * revoca la sesión en todos los servicios.
 */
function crearAutenticar(buscarUsuario) {
  return async function autenticar(req, _res, next) {
    try {
      const [tipo, token] = (req.headers.authorization || '').split(' ');
      if (tipo !== 'Bearer' || !token) throw new HttpError(401, 'No autenticado');

      let payload;
      try {
        payload = verificarToken(token);
      } catch {
        throw new HttpError(401, 'Sesión inválida o expirada');
      }

      const usuario = await buscarUsuario(payload.sub);
      if (!usuario || usuario.estado !== 'activa') throw new HttpError(401, 'Sesión revocada');

      req.usuario = usuario;
      req.token = token;
      next();
    } catch (err) {
      next(err);
    }
  };
}

// Uso: router.get('/ruta', autenticar, permitirRoles('medico', 'admin'), handler)
const permitirRoles = (...roles) => (req, _res, next) => {
  if (!roles.includes(req.usuario?.rol)) return next(new HttpError(403, 'No tiene permisos para esta acción'));
  next();
};

// Protege las rutas /internal: solo otros microservicios conocen SERVICIO_TOKEN.
function soloServicios(req, _res, next) {
  if (!env.servicioToken || req.headers['x-servicio-token'] !== env.servicioToken) {
    return next(new HttpError(403, 'Acceso permitido solo entre servicios'));
  }
  next();
}

module.exports = { firmarToken, verificarToken, crearAutenticar, permitirRoles, soloServicios };
