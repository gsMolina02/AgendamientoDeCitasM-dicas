const { crearConexion } = require('@citasmed/compartido');

// MS3 guarda su bitácora en el esquema "notificaciones".
module.exports = crearConexion('notificaciones');
