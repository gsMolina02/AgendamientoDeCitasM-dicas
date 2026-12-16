const { crearConexion } = require('@citasmed/compartido');

// MS2 guarda sus tablas en el esquema "citas".
module.exports = crearConexion('citas');
