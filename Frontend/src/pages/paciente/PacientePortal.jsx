import { Navigate, Route, Routes } from 'react-router-dom';
import { CalendarPlus, ClipboardList, MessagesSquare } from 'lucide-react';
import PortalRol from '../../components/PortalRol';
import AgendarCita from './AgendarCita';
import MisCitas from './MisCitas';
import AsistenteChat from './AsistenteChat';

const TABS = [
  { id: 'agendar', path: '/paciente', label: 'Agendar cita', icono: CalendarPlus },
  { id: 'citas', path: '/paciente/citas', label: 'Mis citas', icono: ClipboardList },
  { id: 'reprogramar', path: '/paciente/reprogramar', label: 'Reprogramar', icono: MessagesSquare },
];

export default function PacientePortal() {
  return (
    <PortalRol tabs={TABS} subtitulo="Agende y gestione sus citas médicas.">
      <Routes>
        <Route index element={<AgendarCita />} />
        <Route path="citas" element={<MisCitas />} />
        <Route path="reprogramar" element={<AsistenteChat />} />
        <Route path="*" element={<Navigate to="/paciente" replace />} />
      </Routes>
    </PortalRol>
  );
}
