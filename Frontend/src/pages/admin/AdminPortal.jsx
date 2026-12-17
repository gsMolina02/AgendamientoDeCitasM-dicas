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

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 xl:px-10 py-6 sm:py-7 space-y-6">
        <div className="bento-poster-bg rounded-[26px] p-6 sm:p-7 text-white border border-white/10 shadow-lg shadow-[#0B2B26]/15 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white/10 text-clinical-200 border border-white/15 mb-2.5">
              <ShieldCheck className="w-3.5 h-3.5" /> Supervisión Central
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Panel de Administración</h2>
            <p className="text-xs sm:text-sm text-emerald-50/80 mt-1">
              Resumen de citas, revisión de solicitudes de médicos, control de cuentas y asistente virtual.
            </p>
          </div>
          <div className="text-xs font-semibold text-clinical-200 bg-white/10 px-4 py-2.5 rounded-2xl border border-white/15 self-start md:self-auto">
            MedGeneral · Administración
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pb-1">
          {tabs.map((t) => {
            const Icon = t.icono;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => navigate(t.path)}
                className={`px-4 py-2.5 rounded-2xl text-xs flex items-center gap-2 transition ${
                  active
                    ? 'font-bold text-white bg-[#0B2B26] shadow-md shadow-[#0B2B26]/15'
                    : 'font-semibold text-stone-600 bg-white/90 border border-stone-200/90 hover:text-[#0B2B26] hover:border-stone-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {typeof t.badge === 'number' && t.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      active ? 'bg-clinical-400 text-[#0B2B26]' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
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
