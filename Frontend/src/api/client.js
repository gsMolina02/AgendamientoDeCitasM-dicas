const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

export class ApiError extends Error {
  constructor(status, data) {
    super(data?.error || 'Error de conexión con el servidor');
    this.status = status;
    this.detalles = data?.detalles || {};
  }
}

export async function api(ruta, { method = 'GET', body, token } = {}) {
  const esFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers = esFormData ? {} : { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${API_URL}${ruta}`, {
      method,
      headers,
      body: body ? (esFormData ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new ApiError(0, { error: 'No se pudo conectar con el servidor' });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export async function apiBlob(ruta, { token } = {}) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  let res;
  try {
    res = await fetch(`${API_URL}${ruta}`, { headers });
  } catch {
    throw new ApiError(0, { error: 'No se pudo conectar con el servidor' });
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data);
  }
  return res.blob();
}
