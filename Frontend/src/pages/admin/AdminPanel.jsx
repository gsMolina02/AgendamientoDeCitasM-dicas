import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from '../../components/Layout';
import AdminInicio from './AdminInicio';
import Solicitudes from './Solicitudes';
import Usuarios from './Usuarios';
import AgenteIA from './AgenteIA';

const ENLACES = [
  { to: '/admin', label: 'Inicio', icono: '🏠', end: true },
  { to: '/admin/solicitudes', label: 'Solicitudes médicos', icono: '📄' },
  { to: '/admin/usuarios', label: 'Usuarios', icono: '👥' },
  { to: '/admin/agente', label: 'Agente de IA', icono: '🤖' },
];

export default function AdminPanel() {
  return (
    <Layout enlaces={ENLACES}>
      <p className="aviso-demo">Vista de demostración: los datos son de ejemplo y aún no se guardan en la base de datos.</p>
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
