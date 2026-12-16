const { env } = require('./env');
const HttpError = require('./httpError');

/**
 * Cliente HTTP para llamar a otro microservicio por su API interna (/internal/...).
 * Envía SERVICIO_TOKEN y convierte las respuestas de error en HttpError.
 * Si el otro servicio no responde, lanza 503 para que quien llama decida cómo seguir.
 */
function crearCliente(nombreServicio, { timeoutMs = 5000 } = {}) {
  const base = () => env.urls[nombreServicio];

  return async function llamar(ruta, { method = 'GET', body } = {}) {
    let res;
    try {
      res = await fetch(`${base()}${ruta}`, {
        method,
        headers: { 'Content-Type': 'application/json', 'x-servicio-token': env.servicioToken || '' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      throw new HttpError(503, `El servicio de ${nombreServicio} no está disponible`, { servicio: nombreServicio, causa: err.message });
    }
    const datos = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) throw new HttpError(res.status, datos?.error || `Error en el servicio de ${nombreServicio}`, datos?.detalles);
    return datos;
  };
}

module.exports = { crearCliente };
