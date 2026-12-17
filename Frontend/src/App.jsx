import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import RutaProtegida from './components/RutaProtegida';
import AuthPortal from './pages/AuthPortal';
import Verificar from './pages/Verificar';
import Recuperar from './pages/Recuperar';
import AdminPortal from './pages/admin/AdminPortal';
import PacientePortal from './pages/paciente/PacientePortal';
import MedicoPortal from './pages/medico/MedicoPortal';

function SoloInvitado({ children }) {
  const { usuario } = useAuth();
  return usuario ? <Navigate to="/" replace /> : children;
}

const INICIO_POR_ROL = { admin: '/admin', medico: '/medico', paciente: '/paciente' };

// Envía a cada rol a su panel principal (RF-008 paso 4).
function Inicio() {
  const { usuario } = useAuth();
  return <Navigate to={INICIO_POR_ROL[usuario.rol] || '/login'} replace />;
}

// Enlace "Ver mis citas" de los correos (RF-010): lleva a la sección de citas de cada rol.
function CitasDelCorreo() {
  const { usuario } = useAuth();
  return <Navigate to={usuario.rol === 'medico' ? '/medico' : '/paciente/citas'} replace />;
}

export default function App() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Routes>
        <Route path="/login" element={<SoloInvitado><AuthPortal initialMode="login" /></SoloInvitado>} />
        <Route path="/registro" element={<SoloInvitado><AuthPortal initialMode="register" /></SoloInvitado>} />
        <Route path="/recuperar" element={<SoloInvitado><Recuperar /></SoloInvitado>} />
        <Route path="/verificar" element={<Verificar />} />
        <Route
          path="/admin/*"
          element={
            <RutaProtegida roles={['admin']}>
              <AdminPortal />
            </RutaProtegida>
          }
        />
        <Route
          path="/paciente/*"
          element={
            <RutaProtegida roles={['paciente']}>
              <PacientePortal />
            </RutaProtegida>
          }
        />
        <Route
          path="/medico/*"
          element={
            <RutaProtegida roles={['medico']}>
              <MedicoPortal />
            </RutaProtegida>
          }
        />
        <Route path="/citas" element={<RutaProtegida><CitasDelCorreo /></RutaProtegida>} />
        <Route path="/" element={<RutaProtegida><Inicio /></RutaProtegida>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
