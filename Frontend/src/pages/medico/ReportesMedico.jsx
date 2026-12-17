import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Download, FileSpreadsheet, Loader2 } from 'lucide-react';
import { api, apiBlob } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import GraficoLineas from '../../components/graficos/GraficoLineas';

const SERIES = [
  { clave: 'atendidas', nombre: 'Atendidas', color: '#0D9488' },
  { clave: 'canceladas', nombre: 'Canceladas', color: '#F43F5E' },
];

const RANGOS = [
  [7, '7 días'],
  [30, '30 días'],
  [90, '90 días'],
];

const ESTADOS = {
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

// RF-007: reporte individual de asistencia para el médico (MS4 Python + FastAPI).
export default function ReportesMedico() {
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

  async function exportar(formato) {
    setExportando(formato);
    try {
      const blob = await apiBlob(`/reportes/exportar?${construirQuery({ formato })}`, { token });
      const r = reporte?.rango;
      const nombre = r ? `mi-reporte-citas-${r.desde}-a-${r.hasta}.${formato}` : `mi-reporte-citas.${formato}`;
      descargarBlob(blob, nombre);
      showToast(`Reporte ${formato.toUpperCase()} descargado correctamente.`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setExportando(null);
    }
  }

  const datosGrafico = useMemo(
    () => (reporte?.serieDiaria || []).map((d) => ({ ...d, fecha: new Date(`${d.fecha}T12:00:00`) })),
    [reporte]
  );

  const res = reporte?.resumen || {
    total: 0,
    agendadas: 0,
    atendidas: 0,
    inasistencias: 0,
    canceladas: 0,
    tasaAsistencia: 0,
  };
  const detalle = reporte?.detalle || [];

  return (
    <div className="bg-white rounded-[26px] border border-stone-200/90 shadow-sm p-5 sm:p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-stone-100">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#0B2B26] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-clinical-600" /> Mis reportes de atención
          </h3>
          <p className="text-xs text-stone-500">
            Consulte estadísticas de sus consultas atendidas, inasistencias y cancelaciones, y descárguelas en PDF o CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 bg-slate-100 border border-slate-200 rounded-xl">
            {RANGOS.map(([dias, texto]) => {
              const activo = !desde && !hasta && rango === dias;
              return (
                <button
                  key={dias}
                  type="button"
                  onClick={() => {
                    setDesde('');
                    setHasta('');
                    setRango(dias);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs transition ${
                    activo ? 'bg-white text-oxford-900 font-bold shadow-sm' : 'text-slate-500 hover:text-oxford-900'
                  }`}
                >
                  {texto}
                </button>
              );
            })}
          </div>
          <input
            type="date"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
            aria-label="Fecha desde"
            className="px-2.5 py-1 rounded-xl border border-slate-300 text-xs text-oxford-900 outline-none focus:border-clinical-600"
          />
          <input
            type="date"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            aria-label="Fecha hasta"
            className="px-2.5 py-1 rounded-xl border border-slate-300 text-xs text-oxford-900 outline-none focus:border-clinical-600"
          />
          <button
            type="button"
            disabled={Boolean(exportando)}
            onClick={() => exportar('csv')}
            className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-oxford-900 font-bold text-xs flex items-center gap-1.5 disabled:opacity-60"
          >
            {exportando === 'csv' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />}
            CSV
          </button>
          <button
            type="button"
            disabled={Boolean(exportando)}
            onClick={() => exportar('pdf')}
            className="px-3 py-1.5 rounded-xl bg-oxford-900 hover:bg-oxford-800 text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-60"
          >
            {exportando === 'pdf' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5 text-clinical-400" />}
            PDF
          </button>
        </div>
      </div>

      {cargando && !reporte ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin" /> Cargando reporte…
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              ['Total consultas', res.total, 'bg-[#FBF8F1] border-stone-200/90 text-[#0B2B26]', 'text-stone-500'],
              ['Atendidas', res.atendidas, 'bg-[#E5F4F0] border-clinical-200/80 text-emerald-800', 'text-clinical-800/80'],
              ['Inasistencias', res.inasistencias, 'bg-amber-50/80 border-amber-200/80 text-amber-800', 'text-amber-700/80'],
              ['Tasa de asistencia', `${res.tasaAsistencia}%`, 'bento-poster-bg border-white/10 text-clinical-200', 'text-emerald-100/80'],
            ].map(([label, val, cardCls, lblCls]) => (
              <div key={label} className={`rounded-[22px] border p-5 shadow-sm ${cardCls}`}>
                <div className={`text-[11px] font-semibold ${lblCls}`}>{label}</div>
                <div className="font-display text-3xl font-semibold mt-1.5 tabular-nums">{val}</div>
              </div>
            ))}
          </div>

          {datosGrafico.length > 0 && (
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-oxford-900">Evolución diaria de atención</span>
                <span className="text-[11px] font-mono text-slate-400">
                  {reporte?.rango?.desde} → {reporte?.rango?.hasta}
                </span>
              </div>
              <GraficoLineas datos={datosGrafico} series={SERIES} alto={220} />
            </div>
          )}

          <div>
            <h4 className="text-xs font-bold text-oxford-900 mb-2">Detalle de citas ({detalle.length})</h4>
            {detalle.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                No tiene citas registradas en el período seleccionado.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-200 text-[11px] uppercase tracking-wider">
                      <th className="py-2 px-3">Fecha y hora</th>
                      <th className="py-2 px-3">Paciente</th>
                      <th className="py-2 px-3">Modalidad</th>
                      <th className="py-2 px-3">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {detalle.map((c) => {
                      const [lbl, cls] = ESTADOS[c.estado] || [c.estado, 'bg-slate-100 text-slate-600'];
                      return (
                        <tr key={c.id} className="hover:bg-slate-50 transition">
                          <td className="py-2.5 px-3 font-mono text-[11px]">
                            {c.fecha} · {c.hora}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-oxford-900">{c.paciente}</td>
                          <td className="py-2.5 px-3 capitalize">{c.modalidad}</td>
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${cls}`}>{lbl}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
