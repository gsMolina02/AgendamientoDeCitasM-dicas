import { useMemo, useState } from 'react';
import Modal from '../../components/Modal';
import Etiqueta from '../../components/Etiqueta';
import { usuarios as usuariosDemo } from '../../data/demoAdmin';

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

  function cerrar() {
    setBaja(null);
    setMotivo('');
    setConfirmado(false);
  }

  function confirmarBaja(e) {
    e.preventDefault();
    setLista((l) => l.map((u) => (u.id === baja.id ? { ...u, estado: 'inactiva' } : u)));
    setAviso(`La cuenta de ${baja.nombres} fue dada de baja y se le notificó por correo.`);
    cerrar();
  }

  function reactivar(u) {
    setLista((l) => l.map((x) => (x.id === u.id ? { ...x, estado: 'activa' } : x)));
    setAviso(`La cuenta de ${u.nombres} fue reactivada.`);
  }

  return (
    <>
      <div className="encabezado">
        <div>
          <h1>Gestión de usuarios</h1>
          <p className="ayuda">Pacientes y médicos registrados en la plataforma</p>
        </div>
      </div>

      {aviso && (
        <p className="alerta ok" role="status">
          {aviso}
        </p>
      )}

      <div className="filtros">
        <input
          type="search"
          placeholder="Buscar por nombre o correo..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <select value={filtroRol} onChange={(e) => setFiltroRol(e.target.value)} aria-label="Filtrar por rol">
          <option value="todos">Todos los roles</option>
          <option value="paciente">Pacientes</option>
          <option value="medico">Médicos</option>
        </select>
        <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)} aria-label="Filtrar por estado">
          <option value="todos">Todos los estados</option>
          <option value="activa">Activa</option>
          <option value="pendiente">Pendiente</option>
          <option value="inactiva">Inactiva</option>
        </select>
      </div>

      <div className="caja sin-relleno tabla-scroll">
        <table className="tabla">
          <thead>
            <tr>
              <th>Usuario</th>
              <th>Rol</th>
              <th>Estado</th>
              <th>Citas agendadas</th>
              <th>Registro</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtrados.map((u) => (
              <tr key={u.id}>
                <td>
                  <strong>{u.nombres}</strong>
                  <div className="ayuda">{u.email}</div>
                </td>
                <td>
                  <Etiqueta valor={u.rol} />
                </td>
                <td>
                  <Etiqueta valor={u.estado} />
                </td>
                <td>{u.citasAgendadas}</td>
                <td>{u.registro}</td>
                <td className="acciones">
                  {u.estado === 'activa' && (
                    <button className="pequeno peligro-borde" onClick={() => setBaja(u)}>
                      Dar de baja
                    </button>
                  )}
                  {u.estado === 'inactiva' && (
                    <button className="pequeno secundario" onClick={() => reactivar(u)}>
                      Reactivar
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {filtrados.length === 0 && (
              <tr>
                <td colSpan={6} className="vacio">
                  No se encontraron usuarios
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {baja && (
        <Modal titulo="Dar de baja cuenta" onCerrar={cerrar}>
          <p>
            <strong>{baja.nombres}</strong> · <Etiqueta valor={baja.rol} />
          </p>
          {baja.citasAgendadas > 0 ? (
            <>
              <p className="alerta error">
                Este usuario tiene {baja.citasAgendadas} cita(s) en estado «Agendada». Debe cancelarlas o reubicarlas
                antes de dar de baja la cuenta.
              </p>
              <div className="botones">
                <button className="secundario" onClick={cerrar}>
                  Entendido
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={confirmarBaja}>
              <label className="campo">
                <span>Motivo de la desactivación *</span>
                <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} required />
              </label>
              <label className="check">
                <input type="checkbox" checked={confirmado} onChange={(e) => setConfirmado(e.target.checked)} />
                Confirmo que deseo desactivar esta cuenta. Su historial se conservará.
              </label>
              <div className="botones">
                <button type="button" className="secundario" onClick={cerrar}>
                  Cancelar
                </button>
                <button className="peligro" disabled={!confirmado || !motivo.trim()}>
                  Dar de baja
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}
