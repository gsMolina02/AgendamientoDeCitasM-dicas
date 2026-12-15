import { useNavigate } from 'react-router-dom';
import { HeartPulse, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const META_ROL = {
  paciente: {
    badge: 'Paciente',
    badgeClass: 'bg-clinical-100 text-clinical-700',
    subtitle: 'Consultorios de Medicina General',
    roleDesc: 'Paciente',
  },
  medico: {
    badge: 'Médico',
    badgeClass: 'bg-blue-100 text-blue-700',
    subtitle: 'Consultorio de Medicina General',
    roleDesc: 'Médico',
  },
  admin: {
    badge: 'Administración',
    badgeClass: 'bg-purple-100 text-purple-700',
    subtitle: 'Panel de Control y Supervisión',
    roleDesc: 'Administrador',
  },
};

export default function AppNavbar({ tabs = [], activeTab, onSelectTab }) {
  const { usuario, cerrarSesion } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const meta = META_ROL[usuario?.rol] || META_ROL.paciente;

  function salir() {
    cerrarSesion();
    navigate('/login');
    showToast('Sesión finalizada correctamente.', 'info');
  }

  return (
    <nav className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-oxford-900 text-clinical-400 flex items-center justify-center shadow-sm shrink-0">
            <HeartPulse className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm text-oxford-900">MedGeneral</span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${meta.badgeClass}`}>
                {meta.badge}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden sm:block truncate">{meta.subtitle}</p>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-1.5">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab?.(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs transition flex items-center gap-1.5 ${
                  active
                    ? 'font-bold text-oxford-900 bg-slate-100'
                    : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-oxford-900'
                }`}
              >
                {tab.label}
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-clinical-100 text-clinical-700">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 pl-3 border-l border-slate-200 shrink-0">
          <div className="text-right hidden sm:block">
            <div className="text-xs font-bold text-oxford-900 max-w-[180px] truncate">{usuario?.nombres}</div>
            <div className="text-[10px] text-slate-500">{meta.roleDesc}</div>
          </div>
          <button
            type="button"
            onClick={salir}
            title="Cerrar sesión"
            className="p-2 rounded-xl text-slate-400 hover:text-coral-600 hover:bg-coral-50 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </nav>
  );
}
