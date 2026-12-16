// Datos iniciales de MS2: configuración del agente y horario del médico demo.
const { sequelize, HorarioLaboral, AgenteIA } = require('./models');

// Médico demo: lunes a viernes 08:00-16:00, turnos de 30 min y almuerzo 12:00-13:00.
const JORNADA_DEMO = { horaInicio: '08:00', horaFin: '16:00', duracionMin: 30, descansoMin: 0, almuerzoInicio: '12:00', almuerzoFin: '13:00', modalidad: 'mixta' };

async function sembrarCitas({ medicoDemoId, preparar = true }) {
  if (preparar) await sequelize.prepararEsquema();
  await AgenteIA.obtener();
  console.log('[citas] Configuración del agente lista');

  if (!(await HorarioLaboral.count({ where: { medicoId: medicoDemoId } }))) {
    await HorarioLaboral.bulkCreate([1, 2, 3, 4, 5].map((diaSemana) => HorarioLaboral.desdeApi(medicoDemoId, { ...JORNADA_DEMO, diaSemana })));
    console.log('[citas] Horario del médico demo creado (L-V 08:00-16:00)');
  } else {
    console.log('[citas] Horario del médico demo existente');
  }
}

module.exports = { sembrarCitas };
