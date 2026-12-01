import { Calendar } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AppNavbar from '../components/AppNavbar';

// Panel principal para paciente y médico (sin datos quemados; sus módulos se conectarán aquí).
export default function Dashboard() {
  const { usuario } = useAuth();
  const nombre = (usuario?.nombres || '').split(' ')[0] || 'Usuario';

  return (
    <div className="flex-1 flex flex-col">
      <AppNavbar tabs={[{ id: 'inicio', label: 'Inicio' }]} activeTab="inicio" />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        <div className="bg-gradient-to-r from-oxford-900 via-oxford-850 to-oxford-900 rounded-2xl p-6 text-white shadow-sm border border-oxford-800">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-clinical-500/20 text-clinical-300 border border-clinical-500/30 mb-2">
            <Calendar className="w-3.5 h-3.5" /> Gestión de Citas Médicas
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Hola, {nombre}</h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">Este es su panel principal.</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-12 shadow-sm flex flex-col items-center justify-center text-center gap-2">
          <div className="w-12 h-12 rounded-2xl bg-clinical-50 text-clinical-600 border border-clinical-200 flex items-center justify-center mb-1">
            <Calendar className="w-6 h-6" />
          </div>
          <strong className="text-sm font-bold text-oxford-900">Aún no hay información para mostrar</strong>
          <span className="text-xs text-slate-500">Sus citas y su agenda aparecerán aquí.</span>
        </div>
      </main>
    </div>
  );
}
