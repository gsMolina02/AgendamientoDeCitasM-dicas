import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);
const CLAVE = 'citasmed_token';

function leerToken() {
  try {
    return localStorage.getItem(CLAVE);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(leerToken);
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(Boolean(token));

  // Al recargar la página, recupera el usuario a partir del token guardado.
  useEffect(() => {
    if (!token) return;
    api('/auth/perfil', { token })
      .then((d) => setUsuario(d.usuario))
      .catch(() => cerrarSesion())
      .finally(() => setCargando(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function iniciarSesion(email, password) {
    const d = await api('/auth/login', { method: 'POST', body: { email, password } });
    try {
      localStorage.setItem(CLAVE, d.token);
    } catch {
      /* almacenamiento no disponible: la sesión dura hasta recargar */
    }
    setToken(d.token);
    setUsuario(d.usuario);
    return d.usuario;
  }

  function cerrarSesion() {
    try {
      localStorage.removeItem(CLAVE);
    } catch {
      /* ignorar */
    }
    setToken(null);
    setUsuario(null);
  }

  return (
    <AuthContext.Provider value={{ token, usuario, cargando, iniciarSesion, cerrarSesion }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
