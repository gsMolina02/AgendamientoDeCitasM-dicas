import { Navigate, Route, Routes } from 'react-router-dom';
import { CalendarClock, CalendarDays } from 'lucide-react';
import PortalRol from '../../components/PortalRol';
import Pendiente from '../../components/Pendiente';
import HorarioSemanal from './HorarioSemanal';

const TABS = [
  { id: 'agenda', path: '/medico', label: 'Agenda', icono: CalendarDays },
  { id: 'horario', path: '/medico/horario', label: 'Mi horario', icono: CalendarClock },
];

export default function MedicoPortal() {
  return (
    <PortalRol tabs={TABS} subtitulo="Consulte su agenda y administre su horario de atención.">
      <Routes>
        {/* RF-005: agenda del día/semana con registro de asistencia (GET /api/calendario/agenda) */}
        <Route
          index
          element={<Pendiente titulo="Agenda" descripcion="Aquí verá sus citas del día y podrá registrar la asistencia. Este módulo está en desarrollo." />}
        />
        <Route path="horario" element={<HorarioSemanal />} />
        <Route path="*" element={<Navigate to="/medico" replace />} />
      </Routes>
    </PortalRol>
  );
}
