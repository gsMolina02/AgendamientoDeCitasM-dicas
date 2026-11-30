import { Link } from 'react-router-dom';
import { Cabecera } from '../../components/Layout';
import Icono from '../../components/Icono';
import { actividadReciente, resumen, solicitudesMedicos, usuarios, variaciones } from '../../data/demoAdmin';

const ICONO_ACTIVIDAD = {
  solicitud: 'documento',
  cita: 'calendario',
  agente: 'agente',
  cancelacion: 'cerrar',
  registro: 'usuario',
};

const hoy = new Date().toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export default function AdminInicio() {
  const pacientes = usuarios.filter((u) => u.rol === 'paciente' && u.estado === 'activa').length;
  const medicos = usuarios.filter((u) => u.rol === 'medico' && u.estado === 'activa').length;
  const cerradas = resumen.atendidas + resumen.inasistencias + resumen.canceladas;
  const pct = (n) => Math.round((n / cerradas) * 100);

  const indicadores = [
    { titulo: 'Pacientes activos', valor: pacientes, icono: 'usuarios', variacion: variaciones.pacientes },
    { titulo: 'Médicos activos', valor: medicos, icono: 'pulso', variacion: variaciones.medicos },
    { titulo: 'Citas para hoy', valor: resumen.citasHoy, icono: 'calendario', variacion: variaciones.citasHoy },
    { titulo: 'Solicitudes por revisar', valor: solicitudesMedicos.length, icono: 'documento', enlace: '/admin/solicitudes' },
  ];

  return (
    <>
      <Cabecera titulo="Resumen general" subtitulo={hoy.charAt(0).toUpperCase() + hoy.slice(1)} />

      <div className="indicadores">
        {indicadores.map((t) => (
          <div key={t.titulo} className="indicador">
            <div className="indicador-cabecera">
              <span>{t.titulo}</span>
              <span className="indicador-icono">
                <Icono nombre={t.icono} />
              </span>
            </div>
            <div className="indicador-valor">{t.valor}</div>
            {t.variacion && (
              <span className="indicador-pie positivo">{t.variacion} respecto a la semana anterior</span>
            )}
            {t.enlace && (
              <Link to={t.enlace} className="indicador-pie enlace-flecha">
                Revisar solicitudes <Icono nombre="flecha" tamano={14} />
              </Link>
            )}
          </div>
        ))}
      </div>

      <div className="rejilla-panel">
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
            <span className="ok" style={{ width: `${pct(resumen.atendidas)}%` }} />
            <span className="aviso" style={{ width: `${pct(resumen.inasistencias)}%` }} />
            <span className="peligro" style={{ width: `${pct(resumen.canceladas)}%` }} />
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
