const { crearConexion } = require('@citasmed/compartido');

// MS1 guarda sus tablas en el esquema "usuarios".
module.exports = crearConexion('usuarios');
