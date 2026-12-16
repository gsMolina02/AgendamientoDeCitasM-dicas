import { Navigate, Route, Routes } from 'react-router-dom';
import { CalendarClock, CalendarDays } from 'lucide-react';
import PortalRol from '../../components/PortalRol';
import AgendaMedico from './AgendaMedico';
import HorarioSemanal from './HorarioSemanal';

const TABS = [
  { id: 'agenda', path: '/medico', label: 'Agenda', icono: CalendarDays },
  { id: 'horario', path: '/medico/horario', label: 'Mi horario', icono: CalendarClock },
];

export default function MedicoPortal() {
  return (
    <PortalRol tabs={TABS} subtitulo="Consulte su agenda y administre su horario de atención.">
      <Routes>
        <Route index element={<AgendaMedico />} />
        <Route path="horario" element={<HorarioSemanal />} />
        <Route path="*" element={<Navigate to="/medico" replace />} />
      </Routes>
    </PortalRol>
  );
}
