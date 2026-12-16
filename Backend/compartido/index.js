// Librería común de los microservicios de CitasMed.
const { env, requerir } = require('./env');
const HttpError = require('./httpError');
const asyncHandler = require('./asyncHandler');
const { crearConexion, valoresPermitidos } = require('./db');
const { crearApp, manejarErrores } = require('./app');
const { firmarToken, verificarToken, crearAutenticar, permitirRoles, soloServicios } = require('./auth');
const { crearCliente } = require('./clienteServicio');
const { crearUsuariosRemotos } = require('./usuariosRemotos');
const tiempo = require('./tiempo');

// Arranca un servicio: prepara su esquema (si DB_SYNC=true), ejecuta alIniciar y escucha en el puerto indicado.
async function iniciarServicio({ nombre, app, sequelize, puerto, alIniciar }) {
  if (sequelize) {
    await sequelize.authenticate();
    if (env.dbSync) await sequelize.prepararEsquema();
  }
  if (alIniciar) await alIniciar();
  return app.listen(puerto, () => console.log(`[${nombre}] escuchando en el puerto ${puerto}`));
}

module.exports = {
  env,
  requerir,
  HttpError,
  asyncHandler,
  crearConexion,
  valoresPermitidos,
  crearApp,
  manejarErrores,
  firmarToken,
  verificarToken,
  crearAutenticar,
  permitirRoles,
  soloServicios,
  crearCliente,
  crearUsuariosRemotos,
  tiempo,
  iniciarServicio,
};
