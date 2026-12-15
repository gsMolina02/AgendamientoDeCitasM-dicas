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

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-1 mb-6">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-oxford-900 tracking-tight">
              {saludo()}{nombre && `, ${nombre}`}
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">{subtitulo}</p>
          </div>
          <p className="text-xs text-slate-400 sm:text-right">{fechaLarga(hoyLocal())}</p>
        </header>

        {/* En pantallas grandes las pestañas ya están en la barra superior */}
        <nav className="md:hidden flex gap-6 border-b border-slate-200 mb-6 overflow-x-auto">
          {tabs.map((t) => {
            const Icon = t.icono;
            const activo = activa === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => ir(t.id)}
                className={`-mb-px pb-3 text-sm flex items-center gap-2 border-b-2 whitespace-nowrap transition focus:outline-none focus-visible:text-clinical-700 ${
                  activo
                    ? 'border-clinical-600 text-oxford-900 font-semibold'
                    : 'border-transparent text-slate-500 hover:text-oxford-900 hover:border-slate-300'
                }`}
              >
                <Icon className={`w-4 h-4 ${activo ? 'text-clinical-600' : ''}`} />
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
