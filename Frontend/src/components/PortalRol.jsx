import { useLocation, useNavigate } from 'react-router-dom';
import AppNavbar from './AppNavbar';
import { useAuth } from '../context/AuthContext';
import { fechaLarga, hoyLocal } from '../utils/fechas';

function saludo() {
  const h = Number(new Intl.DateTimeFormat('es-EC', { hour: 'numeric', hour12: false, timeZone: 'America/Guayaquil' }).format(new Date()));
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}

/**
 * Estructura común de los portales de paciente y médico: barra superior, encabezado y pestañas.
 * tabs: [{ id, path, label, icono }]. La pestaña activa es la de ruta más larga que coincide.
 */
export default function PortalRol({ tabs, subtitulo, children }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { usuario } = useAuth();
  // Primer nombre sin títulos ("Dra. Andrea Salazar" -> "Dra. Andrea")
  const partes = (usuario?.nombres || '').trim().split(/\s+/);
  const titulo = /^(dra?|lcd[ao]?|ing)\.?$/i.test(partes[0] || '') ? `${partes.shift()} ` : '';
  const nombre = partes[0] ? `${titulo}${partes[0]}` : '';

  const activa =
    [...tabs].sort((a, b) => b.path.length - a.path.length).find((t) => pathname === t.path || pathname.startsWith(`${t.path}/`))?.id ||
    tabs[0].id;
  const ir = (id) => navigate(tabs.find((t) => t.id === id).path);

  return (
    <div className="flex-1 flex flex-col">
      <AppNavbar tabs={tabs} activeTab={activa} onSelectTab={ir} />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 xl:px-10 py-6 sm:py-7 space-y-6">
        <header className="bento-poster-bg relative overflow-hidden rounded-[26px] border border-white/10 shadow-xl shadow-[#0B2B26]/15 px-6 sm:px-8 py-6 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative z-10">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white/10 text-clinical-200 border border-white/15 mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-clinical-300" />
              {usuario?.rol === 'medico' ? 'Portal Médico · Medicina General' : 'Portal del Paciente · MedGeneral'}
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight leading-tight">
              {saludo()}{nombre && `, ${nombre}`}
            </h1>
            <p className="text-xs sm:text-sm text-emerald-50/80 mt-1">{subtitulo}</p>
          </div>

          <div className="relative z-10 flex items-center gap-4 self-start md:self-auto">
            <svg aria-hidden="true" viewBox="0 0 180 36" className="hidden xl:block w-36 h-8 text-clinical-300/70" fill="none">
              <path
                className="ecg-line"
                d="M2 20 H42 L50 20 L57 6 L66 32 L74 14 L82 20 H116 L124 20 L131 9 L139 29 L147 16 L154 20 H178"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div className="text-xs font-semibold text-clinical-200 bg-white/10 border border-white/15 px-4 py-2.5 rounded-2xl">
              {fechaLarga(hoyLocal())}
            </div>
          </div>
        </header>

        {/* En pantallas grandes las pestañas ya están en la barra superior */}
        <nav className="md:hidden flex gap-2 overflow-x-auto pb-1">
          {tabs.map((t) => {
            const Icon = t.icono;
            const activo = activa === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => ir(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 whitespace-nowrap transition ${
                  activo
                    ? 'bg-[#0B2B26] text-white font-bold shadow-sm'
                    : 'bg-white border border-stone-200 text-stone-600 hover:text-[#0B2B26]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </nav>

        {children}
      </main>
    </div>
  );
}
