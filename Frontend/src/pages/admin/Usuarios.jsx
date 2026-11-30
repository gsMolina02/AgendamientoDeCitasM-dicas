import { useMemo, useState } from 'react';
import { Cabecera } from '../../components/Layout';
import Modal from '../../components/Modal';
import Etiqueta from '../../components/Etiqueta';
import Avatar from '../../components/Avatar';
import Icono from '../../components/Icono';
import { usuarios as usuariosDemo } from '../../data/demoAdmin';
import { fecha, ROLES } from '../../utils/formato';

const PESTANAS = [
  ['todos', 'Todos'],
  ['paciente', 'Pacientes'],
  ['medico', 'Médicos'],
];

// RF-013: gestión de usuarios y baja lógica de cuentas.
export default function Usuarios() {
  const [lista, setLista] = useState(usuariosDemo);
  const [busqueda, setBusqueda] = useState('');
  const [filtroRol, setFiltroRol] = useState('todos');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [baja, setBaja] = useState(null);
  const [motivo, setMotivo] = useState('');
  const [confirmado, setConfirmado] = useState(false);
  const [aviso, setAviso] = useState(null);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return lista.filter(
      (u) =>
        (filtroRol === 'todos' || u.rol === filtroRol) &&
        (filtroEstado === 'todos' || u.estado === filtroEstado) &&
        (!q || u.nombres.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
    );
  }, [lista, busqueda, filtroRol, filtroEstado]);

  const cuenta = (rol) => (rol === 'todos' ? lista.length : lista.filter((u) => u.rol === rol).length);

  function cerrar() {
    setBaja(null);
    setMotivo('');
    setConfirmado(false);
  }

  function confirmarBaja(e) {
    e.preventDefault();
    setLista((l) => l.map((u) => (u.id === baja.id ? { ...u, estado: 'inactiva' } : u)));
    setAviso(`La cuenta de ${baja.nombres} fue desactivada. Se envió una notificación por correo.`);
    cerrar();
  }

  function reactivar(u) {
    setLista((l) => l.map((x) => (x.id === u.id ? { ...x, estado: 'activa' } : x)));
    setAviso(`La cuenta de ${u.nombres} fue reactivada.`);
  }

  return (
    <>
      <Cabecera titulo="Usuarios" subtitulo="Pacientes y médicos registrados en la plataforma." />

      {aviso && (
        <div className="alerta ok" role="status">
          <Icono nombre="check" /> {aviso}
        </div>
      )}

      <div className="caja sin-relleno">
        <div className="barra-herramientas">
          <div className="pestanas" role="tablist">
            {PESTANAS.map(([valor, texto]) => (
              <button
                key={valor}
                role="tab"
                aria-selected={filtroRol === valor}
                className={filtroRol === valor ? 'activa' : ''}
                onClick={() => setFiltroRol(valor)}
              >
                {texto} <span>{cuenta(valor)}</span>
              </button>
            ))}
          </div>
          <div className="filtros">
            <label className="buscador">
              <Icono nombre="buscar" tamano={16} />
              <input
                type="search"
                placeholder="Buscar por nombre o correo"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </label>
            <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)} aria-label="Filtrar por estado">
              <option value="todos">Todos los estados</option>
              <option value="activa">Activa</option>
              <option value="pendiente">Pendiente</option>
              <option value="inactiva">Inactiva</option>
            </select>
          </div>
        </div>

        <div className="tabla-scroll">
          <table className="tabla">
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Rol</th>
                <th>Estado</th>
                <th className="numero">Citas agendadas</th>
                <th>Fecha de registro</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {filtrados.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="celda-persona">
                      <Avatar nombre={u.nombres} />
                      <div>
                        <strong>{u.nombres}</strong>
                        <span>{u.email}</span>
                      </div>
                    </div>
                  </td>
                  <td>{ROLES[u.rol]}</td>
                  <td>
                    <Etiqueta valor={u.estado} />
                  </td>
                  <td className="numero">{u.citasAgendadas}</td>
                  <td className="texto-suave">{fecha(u.registro)}</td>
                  <td className="acciones">
                    {u.estado === 'activa' && (
                      <button className="boton-texto peligro" onClick={() => setBaja(u)}>
                        Desactivar
                      </button>
                    )}
                    {u.estado === 'inactiva' && (
                      <button className="boton-texto" onClick={() => reactivar(u)}>
                        Reactivar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filtrados.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="estado-vacio">
                      <Icono nombre="buscar" tamano={28} />
                      <strong>Sin resultados</strong>
                      <span>Pruebe con otro término de búsqueda o filtro.</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="tabla-pie">
          Mostrando {filtrados.length} de {lista.length} usuarios
        </div>
      </div>

      {baja && (
        <Modal titulo="Desactivar cuenta" subtitulo={`${baja.nombres} · ${ROLES[baja.rol]}`} onCerrar={cerrar}>
          {baja.citasAgendadas > 0 ? (
            <>
              <div className="alerta error">
                <Icono nombre="alerta" />
                <span>
                  El usuario tiene <strong>{baja.citasAgendadas} cita(s) agendada(s)</strong>. Cancélelas o reubíquelas
                  antes de desactivar la cuenta.
                </span>
              </div>
              <div className="botones">
                <button className="boton-secundario" onClick={cerrar}>
                  Entendido
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={confirmarBaja}>
              <p className="texto-suave">
                El usuario no podrá iniciar sesión. Su historial de citas se conserva y la cuenta puede reactivarse
                más adelante.
              </p>
              <label className="campo">
                <span>Motivo de la desactivación</span>
                <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} required />
              </label>
              <label className="check">
                <input type="checkbox" checked={confirmado} onChange={(e) => setConfirmado(e.target.checked)} />
                Confirmo que deseo desactivar esta cuenta.
              </label>
              <div className="botones">
                <button type="button" className="boton-secundario" onClick={cerrar}>
                  Cancelar
                </button>
                <button className="boton-peligro" disabled={!confirmado || !motivo.trim()}>
                  Desactivar cuenta
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}
