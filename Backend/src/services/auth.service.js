const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');

const MINUTOS_EXPIRACION_CODIGO = 15; // RNF RF-001

// RNF: contraseñas cifradas con algoritmo seguro (bcrypt).
const hashPassword = (password) => bcrypt.hash(password, 10);
const compararPassword = (password, hash) => bcrypt.compare(password, hash);

const hashCodigo = (codigo) => crypto.createHash('sha256').update(String(codigo)).digest('hex');

function generarCodigoActivacion() {
  const codigo = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
  return {
    codigo,
    hash: hashCodigo(codigo),
    expira: new Date(Date.now() + MINUTOS_EXPIRACION_CODIGO * 60 * 1000),
  };
}

function codigoCoincide(codigo, hashGuardado) {
  if (!hashGuardado) return false;
  const a = Buffer.from(hashCodigo(codigo));
  const b = Buffer.from(hashGuardado);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function generarToken(usuario) {
  return jwt.sign({ sub: usuario.id, rol: usuario.rol }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

const verificarToken = (token) => jwt.verify(token, env.jwtSecret);

module.exports = {
  MINUTOS_EXPIRACION_CODIGO,
  hashPassword,
  compararPassword,
  generarCodigoActivacion,
  codigoCoincide,
  generarToken,
  verificarToken,
};
