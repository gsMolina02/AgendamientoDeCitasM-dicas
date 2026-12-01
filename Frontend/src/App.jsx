import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import RutaProtegida from './components/RutaProtegida';
import AuthPortal from './pages/AuthPortal';
import Verificar from './pages/Verificar';
import Dashboard from './pages/Dashboard';
import AdminPortal from './pages/admin/AdminPortal';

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
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Routes>
        <Route path="/login" element={<SoloInvitado><AuthPortal initialMode="login" /></SoloInvitado>} />
        <Route path="/registro" element={<SoloInvitado><AuthPortal initialMode="register" /></SoloInvitado>} />
        <Route path="/verificar" element={<Verificar />} />
        <Route
          path="/admin/*"
          element={
            <RutaProtegida roles={['admin']}>
              <AdminPortal />
            </RutaProtegida>
          }
        />
        <Route path="/" element={<RutaProtegida><Inicio /></RutaProtegida>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
