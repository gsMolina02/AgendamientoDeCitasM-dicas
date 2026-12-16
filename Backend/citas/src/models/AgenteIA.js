const { DataTypes } = require('sequelize');
const sequelize = require('../db');

const BIENVENIDA = 'Hola, soy el asistente de CitasMed. ¿Para qué fecha le gustaría mover su cita?';

// Configuración del agente conversacional (RF-011; la edita el administrador en RF-012). Una sola fila (id = 1).
const AgenteIA = sequelize.define(
  'AgenteIA',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, defaultValue: 1, field: 'agente_ia_id' },
    nombre: { type: DataTypes.STRING(100), allowNull: false, defaultValue: 'Asistente CitasMed' },
    activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    horasMinimasAntelacion: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 24 },
    opcionesPropuestas: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 3 },
    diasBusqueda: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 14 },
    mensajeBienvenida: { type: DataTypes.TEXT, allowNull: false, defaultValue: BIENVENIDA },
    retroalimentacion: { type: DataTypes.TEXT, allowNull: true },
  },
  { tableName: 'agente_ia', underscored: true }
);

// Rangos permitidos (los usará la validación de RF-012).
AgenteIA.RANGOS = {
  horasMinimasAntelacion: [1, 168],
  opcionesPropuestas: [2, 3],
  diasBusqueda: [1, 60],
};

// Mismos nombres que en bd/agendamientoCitas.sql
for (const [campo, columna, nombre] of [
  ['horasMinimasAntelacion', 'horas_minimas_antelacion', 'agente_antelacion_valida'],
  ['opcionesPropuestas', 'opciones_propuestas', 'agente_opciones_validas'],
  ['diasBusqueda', 'dias_busqueda', 'agente_dias_validos'],
]) {
  const [min, max] = AgenteIA.RANGOS[campo];
  sequelize.agregarCheck('agente_ia', nombre, `${columna} BETWEEN ${min} AND ${max}`);
}

AgenteIA.obtener = async () => (await AgenteIA.findOrCreate({ where: { id: 1 } }))[0];

module.exports = AgenteIA;
