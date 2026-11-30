import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import RutaProtegida from './components/RutaProtegida';
import Login from './pages/Login';
import Registro from './pages/Registro';
import Verificar from './pages/Verificar';
import Dashboard from './pages/Dashboard';
import AdminPanel from './pages/admin/AdminPanel';

function SoloInvitado({ children }) {
  const { usuario } = useAuth();
  return usuario ? <Navigate to="/" replace /> : children;
}

// Envía a cada rol a su panel principal (RF-008 paso 4).
function Inicio() {
  const { usuario } = useAuth();
  if (usuario.rol === 'admin') return <Navigate to="/admin" replace />;
  return <Dashboard />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<SoloInvitado><Login /></SoloInvitado>} />
      <Route path="/registro" element={<SoloInvitado><Registro /></SoloInvitado>} />
      <Route path="/verificar" element={<Verificar />} />
      <Route path="/admin/*" element={<RutaProtegida roles={['admin']}><AdminPanel /></RutaProtegida>} />
      <Route path="/" element={<RutaProtegida><Inicio /></RutaProtegida>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
