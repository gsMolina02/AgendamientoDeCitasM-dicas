import { useMemo, useState } from 'react';
import { AlertCircle, Search, X } from 'lucide-react';
import { usuarios as usuariosDemo } from '../../data/demoAdmin';
import { fecha, ROLES } from '../../utils/formato';
import { useToast } from '../../context/ToastContext';

const PESTANAS = [
  ['todos', 'Todos'],
  ['paciente', 'Pacientes'],
  ['medico', 'Médicos'],
];

const ESTILO_ESTADO = {
  activa: 'bg-clinical-100 text-clinical-700',
  pendiente: 'bg-amber-100 text-amber-800',
  inactiva: 'bg-red-100 text-red-700',
  rechazada: 'bg-slate-100 text-slate-600',
};

const LABEL_ESTADO = {
  activa: 'Activa',
  pendiente: 'Pendiente',
  inactiva: 'Inactiva',
  rechazada: 'Rechazada',
};

// RF-013: gestión de usuarios y baja lógica de cuentas.
export default function AdminUsuariosTab() {
  const { showToast } = useToast();
  const [lista, setLista] = useState(usuariosDemo);
  const [busqueda, setBusqueda] = useState('');
  const [filtroRol, setFiltroRol] = useState('todos');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [baja, setBaja] = useState(null);
  const [motivo, setMotivo] = useState('');
  const [confirmado, setConfirmado] = useState(false);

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
    showToast(`La cuenta de ${baja.nombres} fue desactivada. Se envió una notificación por correo.`, 'info');
    cerrar();
  }

  function reactivar(u) {
    setLista((l) => l.map((x) => (x.id === u.id ? { ...x, estado: 'activa' } : x)));
    showToast(`La cuenta de ${u.nombres} fue reactivada.`, 'success');
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <h3 className="font-bold text-base text-oxford-900">Usuarios registrados</h3>
          <p className="text-xs text-slate-400">Pacientes y médicos registrados en la plataforma.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 rounded-xl bg-slate-100 border border-slate-200">
            {PESTANAS.map(([valor, texto]) => (
              <button
                key={valor}
                type="button"
                onClick={() => setFiltroRol(valor)}
                className={`px-3 py-1 rounded-lg text-xs transition ${
                  filtroRol === valor ? 'bg-white text-oxford-900 font-bold shadow-sm' : 'text-slate-500 hover:text-oxford-900'
                }`}
              >
                {texto} <span className="text-slate-400 ml-0.5">{cuenta(valor)}</span>
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              placeholder="Buscar por nombre o correo"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-300 focus:border-clinical-600 outline-none w-52"
            />
          </div>

          <select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            aria-label="Filtrar por estado"
            className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-300 bg-white text-oxford-900 outline-none"
          >
            <option value="todos">Todos los estados</option>
            <option value="activa">Activa</option>
            <option value="pendiente">Pendiente</option>
            <option value="inactiva">Inactiva</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-slate-400 border-b border-slate-200 text-[11px] uppercase tracking-wider">
              <th className="py-2.5 px-3">Usuario</th>
              <th className="py-2.5 px-3">Rol</th>
              <th className="py-2.5 px-3">Estado</th>
              <th className="py-2.5 px-3 text-right">Citas agendadas</th>
              <th className="py-2.5 px-3">Fecha de registro</th>
              <th className="py-2.5 px-3 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {filtrados.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50 transition">
                <td className="py-3 px-3">
                  <div className="font-semibold text-oxford-900">{u.nombres}</div>
                  <div className="text-[11px] text-slate-400">{u.email}</div>
                </td>
                <td className="py-3 px-3">
                  <span className="px-2 py-0.5 rounded text-[10px] bg-slate-100 font-bold">{ROLES[u.rol]}</span>
                </td>
                <td className="py-3 px-3">
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${ESTILO_ESTADO[u.estado] || ''}`}>
                    {LABEL_ESTADO[u.estado] || u.estado}
                  </span>
                </td>
                <td className="py-3 px-3 text-right font-mono">{u.citasAgendadas}</td>
                <td className="py-3 px-3 text-slate-500">{fecha(u.registro)}</td>
                <td className="py-3 px-3 text-right">
                  {u.estado === 'activa' && (
                    <button
                      type="button"
                      onClick={() => setBaja(u)}
                      className="text-xs font-bold text-coral-600 hover:underline"
                    >
                      Desactivar
                    </button>
                  )}
                  {u.estado === 'inactiva' && (
                    <button
                      type="button"
                      onClick={() => reactivar(u)}
                      className="text-xs font-bold text-clinical-600 hover:underline"
                    >
                      Reactivar
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {filtrados.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400">
                  Sin resultados. Pruebe con otro término de búsqueda o filtro.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
        Mostrando {filtrados.length} de {lista.length} usuarios
      </div>

      {baja && (
        <div className="fixed inset-0 z-50 bg-oxford-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-oxford-900 text-white p-5 flex items-start justify-between">
              <div>
                <h4 className="font-bold text-sm">Desactivar cuenta</h4>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  {baja.nombres} · {ROLES[baja.rol]}
                </p>
              </div>
              <button type="button" onClick={cerrar} className="text-slate-400 hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 text-xs space-y-4">
              {baja.citasAgendadas > 0 ? (
                <>
                  <div className="p-3.5 rounded-xl bg-coral-50 border border-coral-200 text-coral-700 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      El usuario tiene <strong>{baja.citasAgendadas} cita(s) agendada(s)</strong>. Cancélelas o
                      reubíquelas antes de desactivar la cuenta.
                    </span>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={cerrar}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                    >
                      Entendido
                    </button>
                  </div>
                </>
              ) : (
                <form onSubmit={confirmarBaja} className="space-y-4">
                  <p className="text-slate-500">
                    El usuario no podrá iniciar sesión. Su historial de citas se conserva y la cuenta puede reactivarse
                    más adelante.
                  </p>
                  <div>
                    <label className="block font-bold text-oxford-900 mb-1">Motivo de la desactivación</label>
                    <textarea
                      value={motivo}
                      onChange={(e) => setMotivo(e.target.value)}
                      rows={3}
                      required
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:border-clinical-600 outline-none"
                    />
                  </div>
                  <label className="flex items-start gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmado}
                      onChange={(e) => setConfirmado(e.target.checked)}
                      className="mt-0.5 accent-clinical-600"
                    />
                    <span>Confirmo que deseo desactivar esta cuenta.</span>
                  </label>
                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={cerrar}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={!confirmado || !motivo.trim()}
                      className="px-4 py-2 rounded-xl bg-coral-600 hover:bg-coral-500 disabled:opacity-50 text-white font-bold text-xs transition"
                    >
                      Desactivar cuenta
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
