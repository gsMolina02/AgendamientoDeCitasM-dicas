import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from '../../components/Layout';
import AdminInicio from './AdminInicio';
import Solicitudes from './Solicitudes';
import Usuarios from './Usuarios';
import AgenteIA from './AgenteIA';
import { solicitudesMedicos } from '../../data/demoAdmin';

const ENLACES = [
  { to: '/admin', label: 'Resumen', icono: 'inicio', end: true },
  { to: '/admin/solicitudes', label: 'Solicitudes', icono: 'documento', contador: solicitudesMedicos.length },
  { to: '/admin/usuarios', label: 'Usuarios', icono: 'usuarios' },
  { to: '/admin/agente', label: 'Asistente virtual', icono: 'agente' },
];

export default function AdminPanel() {
  return (
    <Layout seccion="Administración" enlaces={ENLACES}>
      <Routes>
        <Route index element={<AdminInicio />} />
        <Route path="solicitudes" element={<Solicitudes />} />
        <Route path="usuarios" element={<Usuarios />} />
        <Route path="agente" element={<AgenteIA />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Layout>
  );
}
