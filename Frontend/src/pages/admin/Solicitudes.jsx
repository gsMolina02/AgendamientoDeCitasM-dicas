import { useState } from 'react';
import { Cabecera } from '../../components/Layout';
import Modal from '../../components/Modal';
import Avatar from '../../components/Avatar';
import Icono from '../../components/Icono';
import { solicitudesMedicos } from '../../data/demoAdmin';
import { fecha } from '../../utils/formato';

const TIPOS_RECHAZO = {
  documento: ['Documento ilegible o con errores', 'El médico podrá reenviar la licencia.'],
  fraude: ['Información falsa o no oficial', 'Rechazo definitivo: se bloquean la cédula y el correo.'],
};

// RF-006: revisión de solicitudes de registro de médicos.
export default function Solicitudes() {
  const [lista, setLista] = useState(solicitudesMedicos);
  const [seleccionada, setSeleccionada] = useState(null);
  const [rechazando, setRechazando] = useState(false);
  const [tipoRechazo, setTipoRechazo] = useState('documento');
  const [motivo, setMotivo] = useState('');
  const [aviso, setAviso] = useState(null);

  function cerrar() {
    setSeleccionada(null);
    setRechazando(false);
    setMotivo('');
    setTipoRechazo('documento');
  }

  function resolver(id, texto) {
    setLista((l) => l.filter((s) => s.id !== id));
    setAviso(texto);
    cerrar();
  }

  function rechazar(e) {
    e.preventDefault();
    resolver(
      seleccionada.id,
      tipoRechazo === 'fraude'
        ? `Se rechazó definitivamente la solicitud de ${seleccionada.nombres}.`
        : `Se solicitó a ${seleccionada.nombres} reenviar su documentación.`
    );
  }

  return (
    <>
      <Cabecera titulo="Solicitudes de médicos" subtitulo="Verifique los datos y la licencia profesional antes de habilitar la cuenta.">
        <span className="pildora">{lista.length} pendientes</span>
      </Cabecera>

      {aviso && (
        <div className="alerta ok" role="status">
          <Icono nombre="check" /> {aviso}
        </div>
      )}

      <div className="caja sin-relleno">
        {lista.length === 0 ? (
          <div className="estado-vacio">
            <Icono nombre="vacio" tamano={32} />
            <strong>Sin solicitudes pendientes</strong>
            <span>Las nuevas solicitudes de registro aparecerán aquí.</span>
          </div>
        ) : (
          <div className="tabla-scroll">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Médico</th>
                  <th>Cédula</th>
                  <th>Consultorio</th>
                  <th>Modalidad</th>
                  <th>Recibida</th>
                  <th aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {lista.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <div className="celda-persona">
                        <Avatar nombre={s.nombres} />
                        <div>
                          <strong>{s.nombres}</strong>
                          <span>{s.email}</span>
                        </div>
                      </div>
                    </td>
                    <td className="mono">{s.cedula}</td>
                    <td>{s.consultorio}</td>
                    <td>{s.modalidad}</td>
                    <td className="texto-suave">{fecha(s.fechaSolicitud)}</td>
                    <td className="acciones">
                      <button className="boton-secundario pequeno" onClick={() => setSeleccionada(s)}>
                        Revisar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {seleccionada && (
        <Modal titulo={seleccionada.nombres} subtitulo={`Solicitud recibida el ${fecha(seleccionada.fechaSolicitud)}`} onCerrar={cerrar}>
          <dl className="detalle">
            <dt>Cédula</dt>
            <dd className="mono">{seleccionada.cedula}</dd>
            <dt>Correo</dt>
            <dd>{seleccionada.email}</dd>
            <dt>Teléfono</dt>
            <dd>{seleccionada.telefono}</dd>
            <dt>Consultorio</dt>
            <dd>{seleccionada.consultorio}</dd>
            <dt>Dirección</dt>
            <dd>{seleccionada.direccion}</dd>
            <dt>Modalidad</dt>
            <dd>{seleccionada.modalidad}</dd>
          </dl>

          <div className="adjunto">
            <span className="adjunto-icono">
              <Icono nombre="clip" />
            </span>
            <div>
              <strong>{seleccionada.licencia}</strong>
              <span>Licencia profesional</span>
            </div>
            <button type="button" className="boton-secundario pequeno">
              Ver documento
            </button>
          </div>

          {!rechazando ? (
            <div className="botones">
              <button className="boton-peligro-borde" onClick={() => setRechazando(true)}>
                Rechazar
              </button>
              <button
                className="boton-primario"
                onClick={() => resolver(seleccionada.id, `La cuenta de ${seleccionada.nombres} fue aprobada y se le notificó por correo.`)}
              >
                Aprobar cuenta
              </button>
            </div>
          ) : (
            <form onSubmit={rechazar} className="formulario-rechazo">
              <fieldset className="opciones">
                <legend>Motivo del rechazo</legend>
                {Object.entries(TIPOS_RECHAZO).map(([valor, [titulo, desc]]) => (
                  <label key={valor} className={`opcion ${tipoRechazo === valor ? 'seleccionada' : ''}`}>
                    <input type="radio" name="tipo" checked={tipoRechazo === valor} onChange={() => setTipoRechazo(valor)} />
                    <div>
                      <strong>{titulo}</strong>
                      <span>{desc}</span>
                    </div>
                  </label>
                ))}
              </fieldset>
              <label className="campo">
                <span>Observación para el médico</span>
                <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} required />
              </label>
              <div className="botones">
                <button type="button" className="boton-secundario" onClick={() => setRechazando(false)}>
                  Volver
                </button>
                <button className="boton-peligro">Confirmar rechazo</button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}
