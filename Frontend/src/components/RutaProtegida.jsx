import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Uso: <RutaProtegida roles={['medico']}><MiPagina /></RutaProtegida>
export default function RutaProtegida({ roles, children }) {
  const { usuario, cargando } = useAuth();
  if (cargando) return <div className="cargando" aria-label="Cargando" />;
  if (!usuario) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(usuario.rol)) return <Navigate to="/" replace />;
  return children;
}
