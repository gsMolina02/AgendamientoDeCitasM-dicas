import { useState } from 'react';
import Modal from '../../components/Modal';
import { solicitudesMedicos } from '../../data/demoAdmin';

const TIPOS_RECHAZO = {
  documento: 'Documento ilegible o con fallas de formato (puede reenviarlo)',
  fraude: 'Intento de fraude o datos no oficiales (bloqueo definitivo)',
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

  function quitar(id, texto) {
    setLista((l) => l.filter((s) => s.id !== id));
    setAviso(texto);
    cerrar();
  }

  const aprobar = (s) => quitar(s.id, `Cuenta de ${s.nombres} aprobada. Se notificó al médico por correo.`);

  function rechazar(e) {
    e.preventDefault();
    quitar(
      seleccionada.id,
      tipoRechazo === 'fraude'
        ? `Solicitud de ${seleccionada.nombres} rechazada definitivamente. Cédula y correo bloqueados.`
        : `Solicitud de ${seleccionada.nombres} rechazada. Se pidió reenviar la documentación.`
    );
  }

  return (
    <>
      <div className="encabezado">
        <div>
          <h1>Solicitudes de médicos</h1>
          <p className="ayuda">Revise la licencia profesional antes de aprobar la cuenta</p>
        </div>
        <span className="contador">{lista.length} pendientes</span>
      </div>

      {aviso && (
        <p className="alerta ok" role="status">
          {aviso}
        </p>
      )}

      {lista.length === 0 ? (
        <div className="caja vacio">No hay solicitudes pendientes 🎉</div>
      ) : (
        <div className="caja sin-relleno tabla-scroll">
          <table className="tabla">
            <thead>
              <tr>
                <th>Médico</th>
                <th>Cédula</th>
                <th>Consultorio</th>
                <th>Modalidad</th>
                <th>Fecha</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {lista.map((s) => (
                <tr key={s.id}>
                  <td>
                    <strong>{s.nombres}</strong>
                    <div className="ayuda">{s.email}</div>
                  </td>
                  <td>{s.cedula}</td>
                  <td>{s.consultorio}</td>
                  <td>{s.modalidad}</td>
                  <td>{s.fechaSolicitud}</td>
                  <td className="acciones">
                    <button className="pequeno" onClick={() => setSeleccionada(s)}>
                      Revisar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {seleccionada && (
        <Modal titulo="Revisar solicitud" onCerrar={cerrar}>
          <dl className="detalle">
            <dt>Nombres</dt>
            <dd>{seleccionada.nombres}</dd>
            <dt>Cédula</dt>
            <dd>{seleccionada.cedula}</dd>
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
            <dt>Licencia</dt>
            <dd>
              <span className="archivo">📎 {seleccionada.licencia}</span>
            </dd>
          </dl>

          {!rechazando ? (
            <div className="botones">
              <button className="peligro-borde" onClick={() => setRechazando(true)}>
                Rechazar
              </button>
              <button onClick={() => aprobar(seleccionada)}>Aprobar cuenta</button>
            </div>
          ) : (
            <form onSubmit={rechazar}>
              <fieldset className="opciones">
                <legend>Tipo de rechazo</legend>
                {Object.entries(TIPOS_RECHAZO).map(([valor, texto]) => (
                  <label key={valor}>
                    <input
                      type="radio"
                      name="tipo"
                      value={valor}
                      checked={tipoRechazo === valor}
                      onChange={() => setTipoRechazo(valor)}
                    />
                    {texto}
                  </label>
                ))}
              </fieldset>
              <label className="campo">
                <span>Motivo (se enviará al médico)</span>
                <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} required />
              </label>
              <div className="botones">
                <button type="button" className="secundario" onClick={() => setRechazando(false)}>
                  Volver
                </button>
                <button className="peligro">Confirmar rechazo</button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}
