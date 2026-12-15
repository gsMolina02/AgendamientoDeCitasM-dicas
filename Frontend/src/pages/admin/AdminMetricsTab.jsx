import { useMemo, useState } from 'react';
import { Bot, Calendar, FileCheck, User, Video, XCircle } from 'lucide-react';
import GraficoLineas from '../../components/graficos/GraficoLineas';
import Sparkline from '../../components/graficos/Sparkline';
import { actividadReciente, citasPorDia, proximasCitas, resumen, usuarios, variaciones } from '../../data/demoAdmin';

const SERIES = [
  { clave: 'agendadas', nombre: 'Agendadas', color: '#0D9488' },
  { clave: 'canceladas', nombre: 'Canceladas', color: '#F43F5E' },
];

const RANGOS = [
  [7, '7 días'],
  [30, '30 días'],
  [90, '90 días'],
];

function ActivityIcon({ tipo }) {
  if (tipo === 'solicitud') return <FileCheck className="w-3.5 h-3.5 text-clinical-700" />;
  if (tipo === 'cita') return <Calendar className="w-3.5 h-3.5 text-clinical-700" />;
  if (tipo === 'agente') return <Bot className="w-3.5 h-3.5 text-blue-700" />;
  if (tipo === 'cancelacion') return <XCircle className="w-3.5 h-3.5 text-coral-600" />;
  return <User className="w-3.5 h-3.5 text-slate-600" />;
}

export default function AdminMetricsTab() {
  const [rango, setRango] = useState(30);

  const datos = useMemo(() => citasPorDia.slice(-rango), [rango]);
  const totales = useMemo(
    () => Object.fromEntries(SERIES.map((s) => [s.clave, datos.reduce((a, d) => a + d[s.clave], 0)])),
    [datos]
  );

  const pacientes = usuarios.filter((u) => u.rol === 'paciente' && u.estado === 'activa').length;
  const medicos = usuarios.filter((u) => u.rol === 'medico' && u.estado === 'activa').length;
  const ultimos14 = citasPorDia.slice(-14);
  const cerradas = resumen.atendidas + resumen.inasistencias + resumen.canceladas;
  const pct = (n) => Math.round((n / cerradas) * 100);
  const tasaAsistencia = Math.round((resumen.atendidas / (resumen.atendidas + resumen.inasistencias)) * 100);

  const indicadores = [
    { titulo: 'Citas para hoy', valor: resumen.citasHoy, variacion: variaciones.citasHoy, serie: ultimos14.map((d) => d.agendadas) },
    { titulo: 'Pacientes activos', valor: pacientes, variacion: variaciones.pacientes, serie: [1, 1, 2, 2, 2, 2, 3, 3] },
    { titulo: 'Médicos activos', valor: medicos, variacion: variaciones.medicos, serie: [1, 1, 1, 1, 2, 2, 2, 2] },
    { titulo: 'Tasa de asistencia', valor: `${tasaAsistencia}%`, variacion: '+2,4 pts', serie: [84, 86, 85, 88, 87, 89, 90, tasaAsistencia] },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {indicadores.map((t) => (
          <div key={t.titulo} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <span className="text-xs font-semibold text-slate-500">{t.titulo}</span>
            <div className="flex items-end justify-between gap-2 mt-2">
              <div>
                <div className="text-2xl font-black text-oxford-900 tabular-nums leading-none">{t.valor}</div>
                <span className="text-[11px] text-slate-500 mt-1.5 block">
                  <span className="text-clinical-700 font-bold">↑ {t.variacion}</span> vs. semana anterior
                </span>
              </div>
              <Sparkline datos={t.serie} ancho={88} alto={36} />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-bold text-sm text-oxford-900">Citas por día</h3>
              <ul className="flex items-center gap-4 mt-1 text-xs text-slate-500">
                {SERIES.map((s) => (
                  <li key={s.clave} className="flex items-center gap-1.5">
                    <span className="grafico-muestra" style={{ background: s.color }} />
                    <span>{s.nombre}</span>
                    <strong className="text-oxford-900 tabular-nums">{totales[s.clave].toLocaleString('es-EC')}</strong>
                  </li>
                ))}
              </ul>
            </div>
            <div className="inline-flex p-0.5 bg-slate-100 border border-slate-200 rounded-xl self-start sm:self-auto">
              {RANGOS.map(([dias, texto]) => (
                <button
                  key={dias}
                  type="button"
                  onClick={() => setRango(dias)}
                  className={`px-3 py-1 rounded-lg text-xs transition ${
                    rango === dias ? 'bg-white text-oxford-900 font-bold shadow-sm' : 'text-slate-500 hover:text-oxford-900'
                  }`}
                >
                  {texto}
                </button>
              ))}
            </div>
          </div>
          <GraficoLineas datos={datos} series={SERIES} alto={260} />
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-sm text-oxford-900">Estado de citas</h3>
              <span className="text-[11px] text-slate-400">Últimos 7 días</span>
            </div>
            <div className="mb-4">
              <span className="text-3xl font-black text-oxford-900 tabular-nums">{resumen.citasSemana}</span>
              <span className="text-xs text-slate-400 ml-2">citas programadas</span>
            </div>
            <div className="flex gap-1 h-2.5 mb-5">
              <span className="bg-clinical-600 rounded-l-full" style={{ width: `${pct(resumen.atendidas)}%` }} />
              <span className="bg-amber-500" style={{ width: `${pct(resumen.inasistencias)}%` }} />
              <span className="bg-coral-500 rounded-r-full" style={{ width: `${pct(resumen.canceladas)}%` }} />
            </div>
            <ul className="divide-y divide-slate-100 text-xs">
              {[
                ['bg-clinical-600', 'Atendidas', resumen.atendidas],
                ['bg-amber-500', 'Inasistencias', resumen.inasistencias],
                ['bg-coral-500', 'Canceladas', resumen.canceladas],
              ].map(([dot, nombre, n]) => (
                <li key={nombre} className="py-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-600">
                    <span className={`w-2.5 h-2.5 rounded-sm ${dot}`} />
                    <span>{nombre}</span>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    <strong className="text-oxford-900">{n}</strong>
                    <span className="text-slate-400 w-9 text-right">{pct(n)}%</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100">
            <span className="text-[11px] font-semibold text-slate-500 block mb-2">Modalidad</span>
            <div className="flex gap-1 text-[11px] font-bold">
              <span className="bg-clinical-100 text-clinical-800 px-2.5 py-1.5 rounded-l-lg" style={{ width: '64%' }}>
                Presencial 64%
              </span>
              <span className="bg-slate-100 text-slate-700 px-2.5 py-1.5 rounded-r-lg" style={{ width: '36%' }}>
                Virtual 36%
              </span>
            </div>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-sm text-oxford-900">Próximas citas de hoy</h3>
            <span className="text-xs text-slate-400">{proximasCitas.length} pendientes</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-200 text-[11px] uppercase tracking-wider">
                  <th className="py-2.5 px-3">Hora</th>
                  <th className="py-2.5 px-3">Paciente</th>
                  <th className="py-2.5 px-3">Médico</th>
                  <th className="py-2.5 px-3">Modalidad</th>
                  <th className="py-2.5 px-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {proximasCitas.map((c) => (
                  <tr key={c.hora + c.paciente} className="hover:bg-slate-50 transition">
                    <td className="py-2.5 px-3 font-mono font-bold text-oxford-900">{c.hora}</td>
                    <td className="py-2.5 px-3 font-semibold text-oxford-900">{c.paciente}</td>
                    <td className="py-2.5 px-3">{c.medico}</td>
                    <td className="py-2.5 px-3">
                      <span className="inline-flex items-center gap-1 text-slate-600">
                        {c.modalidad === 'Virtual' ? (
                          <Video className="w-3.5 h-3.5 text-blue-600" />
                        ) : (
                          <User className="w-3.5 h-3.5 text-clinical-600" />
                        )}
                        {c.modalidad}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          c.estado === 'Confirmada' ? 'bg-clinical-100 text-clinical-800' : 'bg-blue-50 text-blue-700'
                        }`}
                      >
                        {c.estado}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-sm text-oxford-900">Actividad reciente</h3>
            <span className="text-xs text-slate-400">Hoy</span>
          </div>
          <ul className="divide-y divide-slate-100 text-xs">
            {actividadReciente.map((a) => (
              <li key={a.hora + a.actor} className="py-3 first:pt-0 last:pb-0 flex items-start gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                  <ActivityIcon tipo={a.tipo} />
                </span>
                <p className="flex-1 text-slate-600 leading-snug">
                  <strong className="text-oxford-900">{a.actor}</strong> {a.texto}
                </p>
                <time className="text-[11px] font-mono text-slate-400 shrink-0">{a.hora}</time>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
