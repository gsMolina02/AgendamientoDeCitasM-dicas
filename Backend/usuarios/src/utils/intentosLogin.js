// RN-10 / RF-008: control de intentos fallidos de inicio de sesión (bloqueo de 15 min tras 5 fallos).
const MAX_INTENTOS = 5;
const BLOQUEO_MS = 15 * 60 * 1000;

function crearControlIntentos({ maxIntentos = MAX_INTENTOS, bloqueoMs = BLOQUEO_MS } = {}) {
  const registros = new Map();

  function estaBloqueado(clave, ahora = Date.now()) {
    if (!clave) return { bloqueado: false, minutosRestantes: 0 };
    const registro = registros.get(clave);
    if (!registro || !registro.bloqueadoHasta) return { bloqueado: false, minutosRestantes: 0 };
    if (registro.bloqueadoHasta <= ahora) {
      registros.delete(clave);
      return { bloqueado: false, minutosRestantes: 0 };
    }
    const minutosRestantes = Math.max(1, Math.ceil((registro.bloqueadoHasta - ahora) / 60000));
    return { bloqueado: true, minutosRestantes };
  }

  function registrarFallo(clave, ahora = Date.now()) {
    if (!clave) return { bloqueado: false, intentosRestantes: maxIntentos, minutosRestantes: 0 };
    const actual = registros.get(clave);
    const fallos = (actual && (!actual.bloqueadoHasta || actual.bloqueadoHasta <= ahora) ? actual.fallos : 0) + 1;

    if (fallos >= maxIntentos) {
      const bloqueadoHasta = ahora + bloqueoMs;
      registros.set(clave, { fallos: 0, bloqueadoHasta });
      return {
        bloqueado: true,
        intentosRestantes: 0,
        minutosRestantes: Math.max(1, Math.ceil(bloqueoMs / 60000)),
      };
    }

    registros.set(clave, { fallos, bloqueadoHasta: null });
    return { bloqueado: false, intentosRestantes: maxIntentos - fallos, minutosRestantes: 0 };
  }

  function limpiar(clave) {
    if (clave) registros.delete(clave);
  }

  return { estaBloqueado, registrarFallo, limpiar };
}

module.exports = { MAX_INTENTOS, BLOQUEO_MS, crearControlIntentos };
