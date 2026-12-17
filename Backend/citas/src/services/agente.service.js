const { Op } = require('sequelize');
const { HttpError, tiempo: t } = require('@citasmed/compartido');
const env = require('../config');
const { Cita, AgenteIA, ConversacionAgenteIA, MensajeAgenteIA } = require('../models');
const { modalidadPermitida } = require('../utils/agenda');
const { disponibilidad } = require('./calendario.service');
const { reagendarCita } = require('./citas.service');
const { usuarios } = require('./personas');
const { normalizarHistorial, textoDe, validarConfigAgente } = require('../utils/historial');

const MAX_ITERACIONES = 6;
const MSG_FALLBACK = 'El asistente no está disponible en este momento. Puede reprogramar su cita desde el agendamiento estándar.';

// Cliente perezoso: el backend arranca aunque no haya credenciales de Anthropic configuradas.
let cliente;
function obtenerCliente() {
  if (!cliente) {
    const sdk = require('@anthropic-ai/sdk');
    const Anthropic = sdk.default || sdk;
    cliente = new Anthropic({ timeout: 20000, maxRetries: 1 });
  }
  return cliente;
}

const HERRAMIENTAS = [
  {
    name: 'listar_citas',
    description: 'Lista las citas agendadas futuras del paciente con su id, médico, fecha, hora y modalidad.',
    strict: true,
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'buscar_horarios',
    description:
      'Busca turnos libres con el mismo médico de una cita para reprogramarla. Devuelve pocas opciones; si no hay en el rango pedido, devuelve las alternativas más cercanas.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        cita_id: { type: 'integer', description: 'Id de la cita a reprogramar' },
        fecha_desde: { type: 'string', description: 'Fecha inicial YYYY-MM-DD' },
        fecha_hasta: { type: 'string', description: 'Fecha final YYYY-MM-DD (igual a fecha_desde si es un solo día)' },
        franja: { type: 'string', enum: ['manana', 'tarde', 'cualquiera'], description: 'Preferencia horaria del paciente' },
      },
      required: ['cita_id', 'fecha_desde', 'fecha_hasta', 'franja'],
      additionalProperties: false,
    },
  },
  {
    name: 'reagendar_cita',
    description: 'Mueve la cita al turno indicado. Solo debe llamarse después de que el paciente confirme explícitamente la opción.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        cita_id: { type: 'integer' },
        nuevo_inicio: { type: 'string', description: 'Valor "inicio" (ISO 8601) de una opción devuelta por buscar_horarios' },
      },
      required: ['cita_id', 'nuevo_inicio'],
      additionalProperties: false,
    },
  },
];

function promptSistema(paciente, config) {
  const hoy = t.hoyLocal();
  return `Eres el asistente de reprogramación de citas de CitasMed, un sistema de citas médicas en Ecuador.
Hablas con ${paciente.nombres}, paciente registrado. Hoy es ${t.formatoLargo(t.instante(hoy, '12:00')).split(',')[0]} (${hoy}).

Tu única tarea es ayudar a reprogramar citas existentes del paciente:
1. Identifica la cita (usa listar_citas; si hay varias, pregunta cuál).
2. Interpreta la preferencia de fecha y horario ("el jueves en la tarde", "la próxima semana") y busca con buscar_horarios.
3. Presenta las opciones devueltas de forma breve, con día, fecha y hora.
4. Pide confirmación explícita antes de llamar a reagendar_cita, y confirma el resultado al final.

Reglas:
- Las citas solo se reprograman con al menos ${config.horasMinimasAntelacion} horas de antelación y dentro de los próximos ${config.diasBusqueda} días.
- No inventes horarios: ofrece únicamente los que devuelven las herramientas.
- Si el mensaje es ambiguo o no trata sobre reprogramar citas, pide una aclaración amable y recuerda en qué puedes ayudar.
- No das consejos médicos. Responde en español, en tono cordial y en pocas líneas, sin formato Markdown.`;
}

async function citaDelPaciente(pacienteId, citaId) {
  const cita = await Cita.findOne({ where: { id: citaId, pacienteId, estado: 'agendada' } });
  if (!cita) throw new HttpError(404, 'No se encontró una cita agendada con ese id');
  return cita;
}

async function listarCitas(pacienteId) {
  const citas = await Cita.findAll({
    where: { pacienteId, estado: 'agendada', inicio: { [Op.gt]: new Date() } },
    order: [['inicio', 'ASC']],
  });
  const medicos = citas.length ? await usuarios.obtenerVarios(citas.map((c) => c.medicoId)) : new Map();
  return citas.map((c) => ({
    cita_id: c.id,
    medico: medicos.get(c.medicoId)?.nombres ?? 'Médico',
    fecha: t.formatoLargo(c.inicio),
    modalidad: c.modalidad,
  }));
}

const enFranja = (hora, franja) => franja === 'cualquiera' || (franja === 'manana' ? hora < '12:00' : hora >= '12:00');

async function buscarHorarios(pacienteId, config, { cita_id, fecha_desde, fecha_hasta, franja }) {
  const cita = await citaDelPaciente(pacienteId, cita_id);
  const hoy = t.hoyLocal();
  const limite = t.sumarDias(hoy, config.diasBusqueda);
  if (!t.esFecha(fecha_desde) || !t.esFecha(fecha_hasta)) throw new HttpError(400, 'Fechas con formato inválido');

  const opciones = async (desde, hasta, filtrarFranja) => {
    const d = desde < hoy ? hoy : desde;
    const h = hasta > limite ? limite : hasta;
    if (h < d) return [];
    const dias = await disponibilidad(cita.medicoId, d, h);
    return dias
      .flatMap((dia) => dia.bloques)
      .filter((b) => modalidadPermitida(b.modalidad, cita.modalidad))
      .filter((b) => !filtrarFranja || enFranja(b.hora, franja))
      .map((b) => ({ inicio: b.inicio, fecha: t.formatoLargo(new Date(b.inicio)) }));
  };

  const exactas = await opciones(fecha_desde, fecha_hasta, true);
  if (exactas.length) return { opciones: exactas.slice(0, config.opcionesPropuestas) };

  // Sin disponibilidad en lo pedido: alternativas más cercanas a la fecha solicitada (RF-011 excepción).
  const todas = await opciones(hoy, limite, false);
  const objetivo = t.instante(fecha_desde < hoy ? hoy : fecha_desde, franja === 'tarde' ? '15:00' : '09:00').getTime();
  const cercanas = todas
    .sort((a, b) => Math.abs(new Date(a.inicio) - objetivo) - Math.abs(new Date(b.inicio) - objetivo))
    .slice(0, config.opcionesPropuestas)
    .sort((a, b) => new Date(a.inicio) - new Date(b.inicio));
  return {
    sin_disponibilidad_en_rango: true,
    opciones: cercanas,
    nota: cercanas.length ? 'No hay turnos en lo solicitado; estas son las alternativas más cercanas.' : 'El médico no tiene turnos libres en el periodo permitido.',
  };
}

async function ejecutarHerramienta(nombre, entrada, ctx) {
  try {
    switch (nombre) {
      case 'listar_citas':
        return { contenido: await listarCitas(ctx.paciente.id) };
      case 'buscar_horarios':
        return { contenido: await buscarHorarios(ctx.paciente.id, ctx.config, entrada) };
      case 'reagendar_cita': {
        const cita = await reagendarCita(ctx.paciente.id, entrada.cita_id, entrada.nuevo_inicio, { conversacionId: ctx.conversacion.id });
        ctx.citasReagendadas.push(cita);
        return { contenido: { ok: true, cita_id: cita.id, nueva_fecha: t.formatoLargo(new Date(cita.inicio)) } };
      }
      default:
        return { contenido: { error: `Herramienta desconocida: ${nombre}` }, error: true };
    }
  } catch (err) {
    // Errores de negocio (turno ocupado, antelación insuficiente...) se devuelven al modelo para que los explique.
    if (err instanceof HttpError) return { contenido: { error: err.message }, error: true };
    throw err;
  }
}

/**
 * RF-011: procesa un mensaje del paciente. Bucle de herramientas sobre la Messages API:
 * mientras el modelo pida herramientas se ejecutan contra la base de datos de MS2.
 * Cada mensaje del paciente y cada respuesta quedan guardados en mensaje_agente_ia.
 */
async function conversar(paciente, { mensaje, historial }) {
  const config = await AgenteIA.obtener();
  if (!config.activo) throw new HttpError(403, MSG_FALLBACK, { fallback: true });
  if (typeof mensaje !== 'string' || !mensaje.trim()) throw new HttpError(400, 'Escriba un mensaje');

  const conversacion = await conversacionAbierta(paciente.id, config.id);
  await MensajeAgenteIA.create({ conversacionId: conversacion.id, emisor: 'paciente', contenido: mensaje.trim().slice(0, 2000) });

  const ctx = { paciente, config, conversacion, citasReagendadas: [] };
  const messages = normalizarHistorial(historial, mensaje);
  const system = promptSistema(paciente, config);
  let respuesta = '';

  try {
    for (let i = 0; i < MAX_ITERACIONES; i += 1) {
      const res = await obtenerCliente().beta.messages.create({
        model: env.claudeModel,
        max_tokens: 16000,
        system,
        tools: HERRAMIENTAS,
        messages,
        output_config: { effort: 'low' }, // chat: prioriza latencia (RNF 3.5 s)
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      });

      if (res.stop_reason === 'refusal') {
        respuesta = 'Lo siento, no puedo ayudar con esa solicitud. Puedo ayudarle a reprogramar sus citas.';
        break;
      }
      if (res.stop_reason !== 'tool_use') {
        respuesta = textoDe(res.content);
        break;
      }

      messages.push({ role: 'assistant', content: res.content });
      const resultados = [];
      for (const bloque of res.content.filter((b) => b.type === 'tool_use')) {
        const r = await ejecutarHerramienta(bloque.name, bloque.input, ctx);
        resultados.push({ type: 'tool_result', tool_use_id: bloque.id, content: JSON.stringify(r.contenido), is_error: Boolean(r.error) });
      }
      messages.push({ role: 'user', content: resultados });
    }
  } catch (err) {
    if (err instanceof HttpError) throw err;
    console.error('Agente IA:', err.status || '', err.message);
    // Si ya se reprogramó la cita, no se pierde el resultado aunque falle la redacción final.
    if (!ctx.citasReagendadas.length) throw new HttpError(503, MSG_FALLBACK, { fallback: true });
  }

  if (!respuesta) {
    respuesta = ctx.citasReagendadas.length
      ? `Listo, su cita quedó reprogramada para el ${t.formatoLargo(new Date(ctx.citasReagendadas[0].inicio))}.`
      : '¿Podría darme más detalles sobre la fecha y el horario que prefiere?';
  }

  await MensajeAgenteIA.create({ conversacionId: conversacion.id, emisor: 'asistente', contenido: respuesta });
  if (ctx.citasReagendadas.length && !conversacion.citaId) await conversacion.update({ citaId: ctx.citasReagendadas[0].id });

  return { respuesta, citasReagendadas: ctx.citasReagendadas, conversacionId: conversacion.id };
}

// Conversación abierta del paciente; si no hay, se inicia una nueva.
async function conversacionAbierta(pacienteId, agenteIaId) {
  const abierta = await ConversacionAgenteIA.findOne({ where: { pacienteId, estado: 'abierta' }, order: [['fechaInicio', 'DESC']] });
  return abierta || ConversacionAgenteIA.create({ pacienteId, agenteIaId });
}

// Cierra las conversaciones abiertas del paciente (al abrir el chat empieza una conversación nueva).
const cerrarConversaciones = (pacienteId) =>
  ConversacionAgenteIA.update({ estado: 'cerrada', fechaFin: new Date() }, { where: { pacienteId, estado: 'abierta' } });

async function bienvenida(paciente) {
  const config = await AgenteIA.obtener();
  if (paciente) await cerrarConversaciones(paciente.id);
  return {
    activo: config.activo,
    mensaje: config.activo ? config.mensajeBienvenida : MSG_FALLBACK,
    horasMinimasAntelacion: config.horasMinimasAntelacion,
  };
}

function configPublica(config) {
  return {
    activo: config.activo,
    horasMinimasAntelacion: config.horasMinimasAntelacion,
    opcionesPropuestas: config.opcionesPropuestas,
    diasBusqueda: config.diasBusqueda,
    mensajeBienvenida: config.mensajeBienvenida,
    retroalimentacion: config.retroalimentacion ?? '',
  };
}

// RF-012: consulta y actualización de parámetros del agente por el administrador.
async function obtenerConfig() {
  return configPublica(await AgenteIA.obtener());
}

async function actualizarConfig(entrada) {
  const { datos, errores } = validarConfigAgente(entrada, AgenteIA.RANGOS);
  if (Object.keys(errores).length) throw new HttpError(400, 'Revise los parámetros del asistente', errores);
  const config = await AgenteIA.obtener();
  await config.update(datos);
  return configPublica(config);
}

module.exports = { conversar, bienvenida, obtenerConfig, actualizarConfig, normalizarHistorial, HERRAMIENTAS };
