import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cabecera } from '../../components/Layout';
import Icono from '../../components/Icono';
import Avatar from '../../components/Avatar';
import GraficoLineas from '../../components/graficos/GraficoLineas';
import Sparkline from '../../components/graficos/Sparkline';
import {
  actividadReciente,
  citasPorDia,
  proximasCitas,
  resumen,
  solicitudesMedicos,
  usuarios,
  variaciones,
} from '../../data/demoAdmin';

const SERIES = [
  { clave: 'agendadas', nombre: 'Agendadas', color: '#257de0' },
  { clave: 'canceladas', nombre: 'Canceladas', color: '#f47230' },
];

const RANGOS = [
  [7, '7 días'],
  [30, '30 días'],
  [90, '90 días'],
];

const ICONO_ACTIVIDAD = {
  solicitud: 'documento',
  cita: 'calendario',
  agente: 'agente',
  cancelacion: 'cerrar',
  registro: 'usuario',
};

const hoy = new Date().toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export default function AdminInicio() {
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
    <>
      <Cabecera titulo="Resumen general" subtitulo={hoy.charAt(0).toUpperCase() + hoy.slice(1)}>
        <Link to="/admin/solicitudes" className="boton-secundario">
          <Icono nombre="documento" tamano={16} /> {solicitudesMedicos.length} solicitudes pendientes
        </Link>
      </Cabecera>

      <div className="indicadores">
        {indicadores.map((t) => (
          <div key={t.titulo} className="indicador">
            <span className="indicador-titulo">{t.titulo}</span>
            <div className="indicador-cuerpo">
              <div>
                <div className="indicador-valor">{t.valor}</div>
                <span className="indicador-variacion">
                  <span className="sube">↑ {t.variacion}</span> vs. semana anterior
                </span>
              </div>
              <Sparkline datos={t.serie} ancho={96} alto={40} />
            </div>
          </div>
        ))}
      </div>

      <div className="dashboard-fila">
        <section className="caja col-2">
          <div className="caja-cabecera">
            <div>
              <h2>Citas por día</h2>
              <ul className="leyenda-linea">
                {SERIES.map((s) => (
                  <li key={s.clave}>
                    <span className="grafico-muestra" style={{ background: s.color }} />
                    {s.nombre} <strong>{totales[s.clave].toLocaleString('es-EC')}</strong>
                  </li>
                ))}
              </ul>
            </div>
            <div className="segmentado" role="group" aria-label="Rango de fechas">
              {RANGOS.map(([dias, texto]) => (
                <button key={dias} className={rango === dias ? 'activo' : ''} aria-pressed={rango === dias} onClick={() => setRango(dias)}>
                  {texto}
                </button>
              ))}
            </div>
          </div>
          <GraficoLineas datos={datos} series={SERIES} alto={290} />
        </section>

        <section className="caja">
          <div className="caja-cabecera">
            <h2>Estado de citas</h2>
            <span className="texto-suave">Últimos 7 días</span>
          </div>
          <div className="cifra-grande">
            {resumen.citasSemana}
            <span>citas programadas</span>
          </div>
          <div className="barra-apilada" role="img" aria-label="Distribución de citas cerradas">
            <span className="ok" style={{ width: `${pct(resumen.atendidas)}%` }} title={`Atendidas: ${resumen.atendidas}`} />
            <span className="aviso" style={{ width: `${pct(resumen.inasistencias)}%` }} title={`Inasistencias: ${resumen.inasistencias}`} />
            <span className="peligro" style={{ width: `${pct(resumen.canceladas)}%` }} title={`Canceladas: ${resumen.canceladas}`} />
          </div>
          <ul className="leyenda">
            {[
              ['ok', 'Atendidas', resumen.atendidas],
              ['aviso', 'Inasistencias', resumen.inasistencias],
              ['peligro', 'Canceladas', resumen.canceladas],
            ].map(([tono, nombre, n]) => (
              <li key={nombre}>
                <span className={`leyenda-color ${tono}`} />
                <span>{nombre}</span>
                <strong>{n}</strong>
                <span className="texto-suave">{pct(n)}%</span>
              </li>
            ))}
          </ul>
          <div className="dato-pie">
            <span>Modalidad</span>
            <div className="modalidad">
              <span style={{ width: '64%' }}>Presencial 64%</span>
              <span style={{ width: '36%' }}>Virtual 36%</span>
            </div>
          </div>
        </section>
      </div>

      <div className="dashboard-fila">
        <section className="caja sin-relleno col-2">
          <div className="caja-cabecera con-relleno">
            <h2>Próximas citas de hoy</h2>
            <span className="texto-suave">{proximasCitas.length} pendientes</span>
          </div>
          <div className="tabla-scroll">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Hora</th>
                  <th>Paciente</th>
                  <th>Médico</th>
                  <th>Modalidad</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {proximasCitas.map((c) => (
                  <tr key={c.hora + c.paciente}>
                    <td className="mono">
                      <strong>{c.hora}</strong>
                    </td>
                    <td>
                      <div className="celda-persona">
                        <Avatar nombre={c.paciente} tamano="sm" />
                        <strong>{c.paciente}</strong>
                      </div>
                    </td>
                    <td>{c.medico}</td>
                    <td>
                      <span className="modalidad-texto">
                        <Icono nombre={c.modalidad === 'Virtual' ? 'agente' : 'usuario'} tamano={14} /> {c.modalidad}
                      </span>
                    </td>
                    <td>
                      <span className={`etiqueta ${c.estado === 'Confirmada' ? 'etiqueta-activa' : 'etiqueta-info'}`}>
                        <span className="etiqueta-punto" />
                        {c.estado}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="caja">
          <div className="caja-cabecera">
            <h2>Actividad reciente</h2>
            <span className="texto-suave">Hoy</span>
          </div>
          <ul className="actividad">
            {actividadReciente.map((a) => (
              <li key={a.hora + a.actor}>
                <span className={`actividad-icono ${a.tipo}`}>
                  <Icono nombre={ICONO_ACTIVIDAD[a.tipo]} tamano={15} />
                </span>
                <p>
                  <strong>{a.actor}</strong> {a.texto}
                </p>
                <time>{a.hora}</time>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
