import { useEffect, useMemo, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { BarChart3, Bot, FileCheck, ShieldCheck, Users } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import AppNavbar from '../../components/AppNavbar';
import AdminMetricsTab from './AdminMetricsTab';
import AdminSolicitudesTab from './AdminSolicitudesTab';
import AdminUsuariosTab from './AdminUsuariosTab';
import AdminAiTab from './AdminAiTab';

export default function AdminPortal() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { token } = useAuth();
  const [pendientes, setPendientes] = useState(0);

  useEffect(() => {
    let activo = true;
    api('/admin/medicos?estado=pendiente', { token })
      .then((d) => {
        if (activo) setPendientes(d.conteo?.pendiente || 0);
      })
      .catch(() => {});
    return () => {
      activo = false;
    };
  }, [token]);

  const tabs = useMemo(
    () => [
      { id: 'resumen', path: '/admin', label: 'Resumen', icono: BarChart3 },
      { id: 'solicitudes', path: '/admin/solicitudes', label: 'Solicitudes', icono: FileCheck, badge: pendientes },
      { id: 'usuarios', path: '/admin/usuarios', label: 'Usuarios', icono: Users },
      { id: 'agente', path: '/admin/agente', label: 'Asistente virtual', icono: Bot },
    ],
    [pendientes]
  );

  const activeTab = pathname.includes('/solicitudes')
    ? 'solicitudes'
    : pathname.includes('/usuarios')
      ? 'usuarios'
      : pathname.includes('/agente')
        ? 'agente'
        : 'resumen';

  function handleSelect(id) {
    const tab = tabs.find((t) => t.id === id);
    if (tab) navigate(tab.path);
  }

  return (
    <div className="flex-1 flex flex-col">
      <AppNavbar tabs={tabs} activeTab={activeTab} onSelectTab={handleSelect} />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        <div className="bg-oxford-950 rounded-2xl p-6 text-white border border-oxford-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-clinical-500/20 text-clinical-300 border border-clinical-400/30 mb-2">
              <ShieldCheck className="w-3.5 h-3.5" /> Supervisión Central
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">Panel de Administración</h2>
            <p className="text-xs text-slate-300 mt-1">
              Resumen de citas, revisión de solicitudes de médicos, control de cuentas y asistente virtual.
            </p>
          </div>
          <div className="text-xs font-mono text-clinical-400 bg-oxford-900 px-3.5 py-2 rounded-xl border border-oxford-800 self-start md:self-auto">
            MedGeneral · Administración
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
          {tabs.map((t) => {
            const Icon = t.icono;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => navigate(t.path)}
                className={`px-4 py-2 rounded-xl text-xs flex items-center gap-2 transition ${
                  active
                    ? 'font-bold text-clinical-700 bg-clinical-50 border border-clinical-200'
                    : 'font-medium text-slate-600 hover:text-oxford-900 hover:bg-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {typeof t.badge === 'number' && t.badge > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <Routes>
          <Route index element={<AdminMetricsTab />} />
          <Route path="solicitudes" element={<AdminSolicitudesTab onCambioPendientes={setPendientes} />} />
          <Route path="usuarios" element={<AdminUsuariosTab />} />
          <Route path="agente" element={<AdminAiTab />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  );
}
