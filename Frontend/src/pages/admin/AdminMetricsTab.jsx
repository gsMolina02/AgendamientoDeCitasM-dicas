import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Loader2, User, Video } from 'lucide-react';
import { api, apiBlob } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import GraficoLineas from '../../components/graficos/GraficoLineas';
import Sparkline from '../../components/graficos/Sparkline';

const SERIES = [
  { clave: 'agendadas', nombre: 'Agendadas / Atendidas', color: '#0D9488' },
  { clave: 'canceladas', nombre: 'Canceladas', color: '#F43F5E' },
];

const RANGOS = [
  [7, '7 días'],
  [30, '30 días'],
  [90, '90 días'],
];

const ESTADOS_BADGE = {
  agendada: ['Agendada', 'bg-clinical-100 text-clinical-800'],
  atendida: ['Atendida', 'bg-emerald-100 text-emerald-800'],
  inasistencia: ['Inasistencia', 'bg-amber-100 text-amber-800'],
  cancelada: ['Cancelada', 'bg-coral-100 text-coral-800'],
};

function descargarBlob(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// RF-007: reportes y analítica global de citas (consumiendo MS4 Reportes en Python + FastAPI).
export default function AdminMetricsTab() {
  const { token } = useAuth();
  const { showToast } = useToast();

  const [rango, setRango] = useState(30);
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [reporte, setReporte] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [exportando, setExportando] = useState(null);

  const construirQuery = useCallback(
    (extra = {}) => {
      const params = new URLSearchParams();
      if (desde && hasta) {
        params.set('desde', desde);
        params.set('hasta', hasta);
      } else {
        params.set('dias', String(rango));
      }
      for (const [k, v] of Object.entries(extra)) params.set(k, v);
      return params.toString();
    },
    [desde, hasta, rango]
  );

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const d = await api(`/reportes/resumen?${construirQuery()}`, { token });
      setReporte(d);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCargando(false);
    }
  }, [construirQuery, token, showToast]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  function seleccionarRango(dias) {
    setDesde('');
    setHasta('');
    setRango(dias);
  }

  async function exportar(formato) {
    setExportando(formato);
    try {
      const blob = await apiBlob(`/reportes/exportar?${construirQuery({ formato })}`, { token });
      const r = reporte?.rango;
      const nombre = r ? `reporte-citas-${r.desde}-a-${r.hasta}.${formato}` : `reporte-citas.${formato}`;
      descargarBlob(blob, nombre);
      showToast(`Reporte ${formato.toUpperCase()} descargado correctamente.`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setExportando(null);
    }
  }

  const datosGrafico = useMemo(() => {
    const serie = reporte?.serieDiaria || [];
    return serie.map((d) => ({
      ...d,
      fecha: new Date(`${d.fecha}T12:00:00`),
    }));
  }, [reporte]);

  const totalesSerie = useMemo(
    () => Object.fromEntries(SERIES.map((s) => [s.clave, datosGrafico.reduce((a, d) => a + (d[s.clave] || 0), 0)])),
    [datosGrafico]
  );

  if (cargando && !reporte) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 flex items-center justify-center gap-2 text-xs text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin" /> Cargando indicadores y reportes…
      </div>
    );
  }

  const res = reporte?.resumen || {
    total: 0,
    agendadas: 0,
    atendidas: 0,
    inasistencias: 0,
    canceladas: 0,
    citasHoy: 0,
    porcentajeAtendidas: 0,
    porcentajeInasistencias: 0,
    porcentajeCanceladas: 0,
    tasaAsistencia: 0,
  };
  const mod = reporte?.modalidad || { presencial: 0, virtual: 0, porcentajePresencial: 0, porcentajeVirtual: 0 };
  const usr = reporte?.usuarios || { pacientesActivos: 0, medicosActivos: 0, solicitudesPendientes: 0 };
  const proximas = reporte?.proximasHoy || [];
  const detalle = reporte?.detalle || [];

  const ultimos14 = datosGrafico.slice(-14).map((d) => d.agendadas);
  const serieSpark = ultimos14.length >= 2 ? ultimos14 : [0, res.citasHoy];

  const indicadores = [
    {
      titulo: 'Citas para hoy',
      valor: res.citasHoy,
      subtitulo: `${res.agendadas} activas en el período`,
      serie: serieSpark,
    },
    {
      titulo: 'Pacientes activos',
      valor: usr.pacientesActivos,
      subtitulo: 'Cuentas verificadas en la plataforma',
      serie: [0, Math.max(1, usr.pacientesActivos)],
    },
    {
      titulo: 'Médicos activos',
      valor: usr.medicosActivos,
      subtitulo: `${usr.solicitudesPendientes} solicitud(es) pendiente(s)`,
      serie: [0, Math.max(1, usr.medicosActivos)],
    },
    {
      titulo: 'Tasa de asistencia',
      valor: `${res.tasaAsistencia}%`,
      subtitulo: `${res.atendidas} atendidas · ${res.inasistencias} inasistencias`,
      serie: [0, res.tasaAsistencia],
    },
  ];

  return (
    <div className="space-y-6">
      {/* Barra de filtros y exportación */}
      <div className="bg-white/95 rounded-[24px] border border-stone-200/90 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 bg-stone-200/60 border border-stone-200/80 rounded-2xl">
            {RANGOS.map(([dias, texto]) => {
              const activo = !desde && !hasta && rango === dias;
              return (
                <button
                  key={dias}
                  type="button"
                  onClick={() => seleccionarRango(dias)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs transition ${
                    activo ? 'bg-[#0B2B26] text-white font-bold shadow-sm' : 'text-stone-600 hover:text-[#0B2B26]'
                  }`}
                >
                  {texto}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <input
              type="date"
              value={desde}
              onChange={(e) => setDesde(e.target.value)}
              aria-label="Fecha desde"
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs text-oxford-900 outline-none focus:border-clinical-600"
            />
            <span className="text-slate-400">a</span>
            <input
              type="date"
              value={hasta}
              onChange={(e) => setHasta(e.target.value)}
              aria-label="Fecha hasta"
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs text-oxford-900 outline-none focus:border-clinical-600"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={Boolean(exportando)}
            onClick={() => exportar('csv')}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-oxford-900 font-bold text-xs flex items-center gap-1.5 disabled:opacity-60 transition"
          >
            {exportando === 'csv' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />}
            Exportar CSV
          </button>
          <button
            type="button"
            disabled={Boolean(exportando)}
            onClick={() => exportar('pdf')}
            className="px-3 py-1.5 rounded-xl bg-oxford-900 hover:bg-oxford-800 text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-60 transition"
          >
            {exportando === 'pdf' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5 text-clinical-400" />}
            Exportar PDF
          </button>
        </div>
      </div>

      {/* Tarjetas KPI Bento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {indicadores.map((t, idx) => {
          const destacada = idx === 3;
          return (
            <div
              key={t.titulo}
              className={`rounded-[24px] border p-5 shadow-sm transition ${
                destacada
                  ? 'bento-poster-bg border-white/10 text-white shadow-lg shadow-[#0B2B26]/15'
                  : idx === 0
                    ? 'bg-[#FBF8F1] border-stone-200/90'
                    : idx === 1
                      ? 'bg-[#E5F4F0] border-clinical-200/80'
                      : 'bg-white border-stone-200/90'
              }`}
            >
              <span className={`text-xs font-semibold ${destacada ? 'text-clinical-200' : 'text-stone-500'}`}>
                {t.titulo}
              </span>
              <div className="flex items-end justify-between gap-2 mt-2.5">
                <div>
                  <div
                    className={`font-display text-3xl font-semibold tabular-nums leading-none ${
                      destacada ? 'text-white' : 'text-[#0B2B26]'
                    }`}
                  >
                    {t.valor}
                  </div>
                  <span className={`text-[11px] mt-2 block ${destacada ? 'text-emerald-100/80' : 'text-stone-500'}`}>
                    {t.subtitulo}
                  </span>
                </div>
                {!destacada && <Sparkline datos={t.serie} ancho={76} alto={32} />}
              </div>
            </div>
          );
        })}
      </div>

      {/* Gráfico de tendencia y estado de citas */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-bold text-sm text-oxford-900">Citas por día</h3>
              <ul className="flex flex-wrap items-center gap-4 mt-1 text-xs text-slate-500">
                {SERIES.map((s) => (
                  <li key={s.clave} className="flex items-center gap-1.5">
                    <span className="grafico-muestra" style={{ background: s.color }} />
                    <span>{s.nombre}</span>
                    <strong className="text-oxford-900 tabular-nums">{totalesSerie[s.clave].toLocaleString('es-EC')}</strong>
                  </li>
                ))}
              </ul>
            </div>
            {reporte?.rango && (
              <span className="text-[11px] text-slate-400 font-mono">
                {reporte.rango.desde} → {reporte.rango.hasta}
              </span>
            )}
          </div>
          {datosGrafico.length > 0 ? (
            <GraficoLineas datos={datosGrafico} series={SERIES} alto={260} />
          ) : (
            <div className="py-12 text-center text-xs text-slate-400">Sin datos en el período seleccionado.</div>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-sm text-oxford-900">Estado de citas</h3>
              <span className="text-[11px] text-slate-400">{reporte?.rango?.dias || rango} días</span>
            </div>
            <div className="mb-4">
              <span className="text-3xl font-black text-oxford-900 tabular-nums">{res.total}</span>
              <span className="text-xs text-slate-400 ml-2">citas en el período</span>
            </div>
            <div className="flex gap-1 h-2.5 mb-5 bg-slate-100 rounded-full overflow-hidden">
              {res.porcentajeAtendidas > 0 && (
                <span className="bg-clinical-600" style={{ width: `${res.porcentajeAtendidas}%` }} />
              )}
              {res.porcentajeInasistencias > 0 && (
                <span className="bg-amber-500" style={{ width: `${res.porcentajeInasistencias}%` }} />
              )}
              {res.porcentajeCanceladas > 0 && (
                <span className="bg-coral-500" style={{ width: `${res.porcentajeCanceladas}%` }} />
              )}
            </div>
            <ul className="divide-y divide-slate-100 text-xs">
              {[
                ['bg-clinical-600', 'Atendidas', res.atendidas, `${res.porcentajeAtendidas}%`],
                ['bg-amber-500', 'Inasistencias', res.inasistencias, `${res.porcentajeInasistencias}%`],
                ['bg-coral-500', 'Canceladas', res.canceladas, `${res.porcentajeCanceladas}%`],
                ['bg-slate-400', 'Agendadas (pendientes)', res.agendadas, '—'],
              ].map(([dot, nombre, n, pctLabel]) => (
                <li key={nombre} className="py-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-600">
                    <span className={`w-2.5 h-2.5 rounded-sm ${dot}`} />
                    <span>{nombre}</span>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    <strong className="text-oxford-900">{n}</strong>
                    <span className="text-slate-400 w-9 text-right">{pctLabel}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100">
            <span className="text-[11px] font-semibold text-slate-500 block mb-2">Modalidad</span>
            {mod.presencial + mod.virtual > 0 ? (
              <div className="flex gap-1 text-[11px] font-bold">
                {mod.presencial > 0 && (
                  <span
                    className="bg-clinical-100 text-clinical-800 px-2.5 py-1.5 rounded-l-lg truncate"
                    style={{ width: `${Math.max(mod.porcentajePresencial, 22)}%` }}
                  >
                    Presencial {mod.porcentajePresencial}%
                  </span>
                )}
                {mod.virtual > 0 && (
                  <span
                    className="bg-slate-100 text-slate-700 px-2.5 py-1.5 rounded-r-lg truncate"
                    style={{ width: `${Math.max(mod.porcentajeVirtual, 22)}%` }}
                  >
                    Virtual {mod.porcentajeVirtual}%
                  </span>
                )}
              </div>
            ) : (
              <span className="text-[11px] text-slate-400">Sin citas registradas en este rango.</span>
            )}
          </div>
        </section>
      </div>

      {/* Próximas citas de hoy + detalle reciente */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-sm text-oxford-900">Próximas citas de hoy</h3>
            <span className="text-xs text-slate-400">{proximas.length} agendada(s)</span>
          </div>
          {proximas.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No hay citas pendientes programadas para hoy.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-200 text-[11px] uppercase tracking-wider">
                    <th className="py-2 px-2">Hora</th>
                    <th className="py-2 px-2">Paciente</th>
                    <th className="py-2 px-2">Médico</th>
                    <th className="py-2 px-2">Modalidad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {proximas.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50 transition">
                      <td className="py-2.5 px-2 font-mono font-bold text-oxford-900">{c.hora}</td>
                      <td className="py-2.5 px-2 font-semibold text-oxford-900">{c.paciente}</td>
                      <td className="py-2.5 px-2">{c.medico}</td>
                      <td className="py-2.5 px-2">
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          {c.modalidad === 'virtual' ? (
                            <Video className="w-3.5 h-3.5 text-blue-600" />
                          ) : (
                            <User className="w-3.5 h-3.5 text-clinical-600" />
                          )}
                          {c.modalidad === 'virtual' ? 'Virtual' : 'Presencial'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-sm text-oxford-900 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-clinical-600" /> Citas del período
            </h3>
            <span className="text-xs text-slate-400">{detalle.length} registro(s)</span>
          </div>
          {detalle.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No existen citas registradas en este rango.</p>
          ) : (
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-200 text-[11px] uppercase tracking-wider">
                    <th className="py-2 px-2">Fecha</th>
                    <th className="py-2 px-2">Paciente</th>
                    <th className="py-2 px-2">Médico</th>
                    <th className="py-2 px-2">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {detalle.slice(0, 20).map((c) => {
                    const [lbl, cls] = ESTADOS_BADGE[c.estado] || [c.estado, 'bg-slate-100 text-slate-600'];
                    return (
                      <tr key={c.id} className="hover:bg-slate-50 transition">
                        <td className="py-2 px-2 font-mono text-[11px] text-slate-600">
                          {c.fecha} · {c.hora}
                        </td>
                        <td className="py-2 px-2 font-semibold text-oxford-900">{c.paciente}</td>
                        <td className="py-2 px-2">{c.medico}</td>
                        <td className="py-2 px-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${cls}`}>{lbl}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
