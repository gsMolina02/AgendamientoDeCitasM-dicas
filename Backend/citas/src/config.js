const { env } = require('@citasmed/compartido');

// Configuración propia de MS2.
module.exports = {
  ...env,
  minutosReserva: Number(process.env.MINUTOS_RESERVA) || 5, // RF-015: duración del bloqueo preventivo
  margenReservaMin: Number(process.env.MARGEN_RESERVA_MIN) || 30, // no se reservan turnos que empiezan antes de este margen
  tareasActivas: process.env.TAREAS_ACTIVAS !== 'false', // recordatorios y limpieza en segundo plano
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
  claudeModel: process.env.CLAUDE_MODEL || 'claude-opus-5-5', // agente conversacional (RF-011)
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
};
