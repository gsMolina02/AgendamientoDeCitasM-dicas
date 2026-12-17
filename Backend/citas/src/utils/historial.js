// Conversión entre el historial del chat (frontend) y los mensajes de la Messages API. Sin acceso a datos.
const MAX_HISTORIAL = 20;

// Historial enviado por el frontend: [{ rol: 'paciente' | 'asistente', texto }]
function normalizarHistorial(historial, mensaje) {
  const mensajes = [];
  const items = Array.isArray(historial) ? historial.slice(-MAX_HISTORIAL) : [];
  for (const item of [...items, { rol: 'paciente', texto: mensaje }]) {
    const texto = typeof item?.texto === 'string' ? item.texto.trim().slice(0, 2000) : '';
    if (!texto) continue;
    const role = item.rol === 'asistente' ? 'assistant' : 'user';
    if (!mensajes.length && role === 'assistant') continue; // la conversación debe iniciar con el usuario
    const ultimo = mensajes[mensajes.length - 1];
    if (ultimo?.role === role) ultimo.content += `\n${texto}`;
    else mensajes.push({ role, content: texto });
  }
  return mensajes;
}

const textoDe = (content) =>
  content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();

// Validación pura de los parámetros del agente conversacional (RF-012).
function validarConfigAgente(entrada = {}, rangos) {
  const errores = {};
  const datos = {};

  if (typeof entrada.activo !== 'boolean') {
    errores.activo = 'Indique si el asistente está habilitado';
  } else {
    datos.activo = entrada.activo;
  }

  for (const [campo, [min, max]] of Object.entries(rangos)) {
    const n = Number(entrada[campo]);
    if (!Number.isInteger(n) || n < min || n > max) {
      errores[campo] = `Ingrese un valor entero entre ${min} y ${max}`;
    } else {
      datos[campo] = n;
    }
  }

  const bienvenida = typeof entrada.mensajeBienvenida === 'string' ? entrada.mensajeBienvenida.trim() : '';
  if (bienvenida.length < 5) errores.mensajeBienvenida = 'Ingrese un mensaje de bienvenida (mínimo 5 caracteres)';
  else if (bienvenida.length > 500) errores.mensajeBienvenida = 'El mensaje de bienvenida no puede superar 500 caracteres';
  else datos.mensajeBienvenida = bienvenida;

  if (entrada.retroalimentacion !== undefined && entrada.retroalimentacion !== null) {
    const retro = String(entrada.retroalimentacion).trim();
    if (retro.length > 500) errores.retroalimentacion = 'La retroalimentación no puede superar 500 caracteres';
    else datos.retroalimentacion = retro || null;
  }

  return { datos, errores };
}

module.exports = { MAX_HISTORIAL, normalizarHistorial, textoDe, validarConfigAgente };
