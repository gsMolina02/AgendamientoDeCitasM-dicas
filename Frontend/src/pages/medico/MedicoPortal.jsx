import { Navigate, Route, Routes } from 'react-router-dom';
import { BarChart3, CalendarClock, CalendarDays } from 'lucide-react';
import PortalRol from '../../components/PortalRol';
import AgendaMedico from './AgendaMedico';
import HorarioSemanal from './HorarioSemanal';
import ReportesMedico from './ReportesMedico';

const TABS = [
  { id: 'agenda', path: '/medico', label: 'Agenda', icono: CalendarDays },
  { id: 'horario', path: '/medico/horario', label: 'Mi horario', icono: CalendarClock },
  { id: 'reportes', path: '/medico/reportes', label: 'Reportes', icono: BarChart3 },
];

export default function MedicoPortal() {
  return (
    <PortalRol tabs={TABS} subtitulo="Consulte su agenda, administre su horario y revise sus reportes de atención.">
      <Routes>
        <Route index element={<AgendaMedico />} />
        <Route path="horario" element={<HorarioSemanal />} />
        <Route path="reportes" element={<ReportesMedico />} />
        <Route path="*" element={<Navigate to="/medico" replace />} />
      </Routes>
    </PortalRol>
  );
}
