const { crearCliente } = require('./clienteServicio');

/**
 * Acceso a los usuarios de MS1 desde otros servicios, con una caché corta en memoria
 * para no consultar al servicio de Usuarios en cada petición.
 */
function crearUsuariosRemotos({ ttlMs = 30000 } = {}) {
  const usuarios = crearCliente('usuarios');
  const cache = new Map(); // id -> { valor, vence }

  const guardar = (u) => {
    cache.set(u.id, { valor: u, vence: Date.now() + ttlMs });
    return u;
  };
  const leer = (id) => {
    const e = cache.get(id);
    return e && e.vence > Date.now() ? e.valor : null;
  };

  async function obtener(id) {
    const num = Number(id);
    const enCache = leer(num);
    if (enCache) return enCache;
    try {
      return guardar(await usuarios(`/internal/usuarios/${num}`));
    } catch (err) {
      if (err.status === 404) return null;
      throw err;
    }
  }

  // Devuelve un Map id -> usuario, consultando a MS1 solo los que no están en caché.
  async function obtenerVarios(ids) {
    const unicos = [...new Set(ids.map(Number).filter(Boolean))];
    const resultado = new Map();
    const faltan = [];
    for (const id of unicos) {
      const u = leer(id);
      if (u) resultado.set(id, u);
      else faltan.push(id);
    }
    if (faltan.length) {
      const lista = await usuarios(`/internal/usuarios?ids=${faltan.join(',')}`);
      lista.forEach((u) => resultado.set(u.id, guardar(u)));
    }
    return resultado;
  }

  async function listarMedicos({ activos = true, ids } = {}) {
    const params = new URLSearchParams();
    if (activos) params.set('activos', 'true');
    if (ids?.length) params.set('ids', ids.join(','));
    const lista = await usuarios(`/internal/medicos?${params}`);
    return lista.map(guardar);
  }

  const olvidar = (id) => cache.delete(Number(id));

  return { obtener, obtenerVarios, listarMedicos, olvidar };
}

module.exports = { crearUsuariosRemotos };
