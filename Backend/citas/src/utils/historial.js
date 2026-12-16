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

module.exports = { MAX_HISTORIAL, normalizarHistorial, textoDe };
