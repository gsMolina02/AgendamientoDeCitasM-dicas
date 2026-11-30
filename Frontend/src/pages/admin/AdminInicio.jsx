import { Link } from 'react-router-dom';
import { actividadReciente, resumen, solicitudesMedicos, usuarios } from '../../data/demoAdmin';

export default function AdminInicio() {
  const pacientes = usuarios.filter((u) => u.rol === 'paciente' && u.estado === 'activa').length;
  const medicos = usuarios.filter((u) => u.rol === 'medico' && u.estado === 'activa').length;
  const totalCerradas = resumen.atendidas + resumen.inasistencias + resumen.canceladas;
  const pct = (n) => Math.round((n / totalCerradas) * 100);

  const tarjetas = [
    { titulo: 'Pacientes activos', valor: pacientes, icono: '🧑' },
    { titulo: 'Médicos activos', valor: medicos, icono: '🩺' },
    { titulo: 'Solicitudes pendientes', valor: solicitudesMedicos.length, icono: '📄', enlace: '/admin/solicitudes' },
    { titulo: 'Citas hoy', valor: resumen.citasHoy, icono: '📅' },
  ];

  return (
    <>
      <div className="encabezado">
        <div>
          <h1>Panel de administración</h1>
          <p className="ayuda">Resumen general de la plataforma</p>
        </div>
      </div>

      <div className="tarjetas-stats">
        {tarjetas.map((t) => (
          <div key={t.titulo} className="stat">
            <span className="stat-icono" aria-hidden="true">{t.icono}</span>
            <div>
              <div className="stat-valor">{t.valor}</div>
              <div className="stat-titulo">{t.titulo}</div>
              {t.enlace && <Link to={t.enlace}>Revisar →</Link>}
            </div>
          </div>
        ))}
      </div>

      <div className="dos-columnas">
        <section className="caja">
          <h2>Citas de la semana</h2>
          <p className="ayuda">{resumen.citasSemana} citas programadas · estado de las ya cerradas</p>
          {[
            ['Atendidas', resumen.atendidas, 'ok'],
            ['Inasistencias', resumen.inasistencias, 'aviso'],
            ['Canceladas', resumen.canceladas, 'peligro'],
          ].map(([nombre, n, tono]) => (
            <div key={nombre} className="barra-progreso">
              <div className="barra-progreso-texto">
                <span>{nombre}</span>
                <span>
                  {n} ({pct(n)}%)
                </span>
              </div>
              <div className="barra-progreso-fondo">
                <div className={`barra-progreso-relleno ${tono}`} style={{ width: `${pct(n)}%` }} />
              </div>
            </div>
          ))}
        </section>

        <section className="caja">
          <h2>Actividad reciente</h2>
          <ul className="actividad">
            {actividadReciente.map((a) => (
              <li key={a.hora + a.texto}>
                <span className="hora">{a.hora}</span>
                <span>{a.texto}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
