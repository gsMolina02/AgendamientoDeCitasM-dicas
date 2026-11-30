const { Usuario } = require('../models');
const HttpError = require('../utils/httpError');
const { verificarToken } = require('../services/auth.service');

// Exige un JWT válido y una cuenta activa.
async function autenticar(req, _res, next) {
  try {
    const [tipo, token] = (req.headers.authorization || '').split(' ');
    if (tipo !== 'Bearer' || !token) throw new HttpError(401, 'No autenticado');

    let payload;
    try {
      payload = verificarToken(token);
    } catch {
      throw new HttpError(401, 'Sesión inválida o expirada');
    }

    const usuario = await Usuario.findByPk(payload.sub);
    // Si la cuenta fue dada de baja, la sesión queda revocada de inmediato (RF-013).
    if (!usuario || usuario.estado !== 'activa') throw new HttpError(401, 'Sesión revocada');

    req.usuario = usuario;
    next();
  } catch (err) {
    next(err);
  }
}

// Uso: router.get('/ruta', autenticar, permitirRoles('medico', 'admin'), handler)
const permitirRoles = (...roles) => (req, _res, next) => {
  if (!roles.includes(req.usuario?.rol)) return next(new HttpError(403, 'No tiene permisos para esta acción'));
  next();
};

module.exports = { autenticar, permitirRoles };
