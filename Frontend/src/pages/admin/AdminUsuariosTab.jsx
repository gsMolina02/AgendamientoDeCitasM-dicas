import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, Loader2, Search, X } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fecha, ROLES } from '../../utils/formato';

const PESTANAS = [
  ['todos', 'Todos'],
  ['paciente', 'Pacientes'],
  ['medico', 'Médicos'],
  ['admin', 'Admins'],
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

// RF-013: gestión de usuarios y baja lógica de cuentas (con cancelación automática de citas futuras).
export default function AdminUsuariosTab() {
  const { token, usuario: sesion } = useAuth();
  const { showToast } = useToast();

  const [lista, setLista] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [filtroRol, setFiltroRol] = useState('todos');
  const [filtroEstado, setFiltroEstado] = useState('todos');

  const [baja, setBaja] = useState(null);
  const [motivo, setMotivo] = useState('');
  const [confirmado, setConfirmado] = useState(false);
  const [errorModal, setErrorModal] = useState(null);
  const [ocupadoId, setOcupadoId] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const d = await api('/admin/usuarios', { token });
      setLista(d.usuarios || []);
    } catch (err) {
      setLista([]);
      showToast(err.message, 'error');
    }
  }, [token, showToast]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const filtrados = useMemo(() => {
    const base = lista || [];
    const q = busqueda.trim().toLowerCase();
    return base.filter(
      (u) =>
        (filtroRol === 'todos' || u.rol === filtroRol) &&
        (filtroEstado === 'todos' || u.estado === filtroEstado) &&
        (!q ||
          u.nombres.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          String(u.cedula || '').includes(q))
    );
  }, [lista, busqueda, filtroRol, filtroEstado]);

  const cuenta = (rol) => {
    const base = lista || [];
    return rol === 'todos' ? base.length : base.filter((u) => u.rol === rol).length;
  };

  function cerrar() {
    setBaja(null);
    setMotivo('');
    setConfirmado(false);
    setErrorModal(null);
  }

  async function confirmarBaja(e) {
    e.preventDefault();
    if (!baja) return;
    setErrorModal(null);
    setOcupadoId(baja.id);
    try {
      const d = await api(`/admin/usuarios/${baja.id}/estado`, {
        method: 'PATCH',
        token,
        body: { estado: 'inactiva', motivo: motivo.trim() },
      });
      showToast(d.mensaje, 'info');
      cerrar();
      await cargar();
    } catch (err) {
      setErrorModal(err.detalles?.motivo || err.detalles?.estado || err.message);
    } finally {
      setOcupadoId(null);
    }
  }

  async function reactivar(u) {
    setOcupadoId(u.id);
    try {
      const d = await api(`/admin/usuarios/${u.id}/estado`, {
        method: 'PATCH',
        token,
        body: { estado: 'activa' },
      });
      showToast(d.mensaje, 'success');
      await cargar();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setOcupadoId(null);
    }
  }

  return (
    <div className="bg-white rounded-[26px] border border-stone-200/90 p-6 shadow-sm space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-stone-100">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#0B2B26]">Usuarios registrados</h3>
          <p className="text-xs text-stone-500">
            Administre cuentas de pacientes, médicos y administradores. Las bajas lógicas conservan el historial.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-2xl bg-stone-200/60 border border-stone-200/80">
            {PESTANAS.map(([valor, texto]) => (
              <button
                key={valor}
                type="button"
                onClick={() => setFiltroRol(valor)}
                className={`px-3 py-1 rounded-xl text-xs transition ${
                  filtroRol === valor ? 'bg-[#0B2B26] text-white font-bold shadow-sm' : 'text-stone-600 hover:text-[#0B2B26]'
                }`}
              >
                {texto} <span className={filtroRol === valor ? 'text-clinical-300 ml-0.5' : 'text-stone-400 ml-0.5'}>{cuenta(valor)}</span>
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              placeholder="Buscar por nombre, correo o cédula"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-300 focus:border-clinical-600 outline-none w-56"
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
            <option value="rechazada">Rechazada</option>
          </select>
        </div>
      </div>

      {lista === null ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin" /> Cargando usuarios…
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-200 text-[11px] uppercase tracking-wider">
                  <th className="py-2.5 px-3">Usuario</th>
                  <th className="py-2.5 px-3">Rol</th>
                  <th className="py-2.5 px-3">Estado</th>
                  <th className="py-2.5 px-3 text-right">Citas futuras</th>
                  <th className="py-2.5 px-3">Fecha de registro</th>
                  <th className="py-2.5 px-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filtrados.map((u) => {
                  const esPropia = u.esPropia || u.id === sesion?.id;
                  const ocupado = ocupadoId === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-3">
                        <div className="font-semibold text-oxford-900 flex items-center gap-1.5">
                          <span>{u.nombres}</span>
                          {esPropia && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-clinical-50 text-clinical-700 border border-clinical-200">
                              Tu cuenta
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {u.email}
                          {u.cedula ? ` · ${u.cedula}` : ''}
                        </div>
                        {u.estado === 'inactiva' && u.motivoBaja && (
                          <div className="text-[10px] text-coral-700 mt-0.5">
                            Motivo de baja: {u.motivoBaja}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded text-[10px] bg-slate-100 font-bold">
                          {ROLES[u.rol] || u.rol}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${ESTILO_ESTADO[u.estado] || ''}`}>
                          {LABEL_ESTADO[u.estado] || u.estado}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono">{u.citasAgendadas}</td>
                      <td className="py-3 px-3 text-slate-500">{u.registro ? fecha(u.registro) : '—'}</td>
                      <td className="py-3 px-3 text-right">
                        {u.estado === 'activa' && !esPropia && (
                          <button
                            type="button"
                            disabled={ocupado}
                            onClick={() => {
                              setErrorModal(null);
                              setBaja(u);
                            }}
                            className="text-xs font-bold text-coral-600 hover:underline disabled:opacity-50"
                          >
                            Desactivar
                          </button>
                        )}
                        {u.estado === 'inactiva' && (
                          <button
                            type="button"
                            disabled={ocupado}
                            onClick={() => reactivar(u)}
                            className="text-xs font-bold text-clinical-600 hover:underline disabled:opacity-50 inline-flex items-center gap-1"
                          >
                            {ocupado && <Loader2 className="w-3 h-3 animate-spin" />}
                            Reactivar
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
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
        </>
      )}

      {baja && (
        <div className="fixed inset-0 z-50 bg-oxford-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-oxford-900 text-white p-5 flex items-start justify-between">
              <div>
                <h4 className="font-bold text-sm">Desactivar cuenta</h4>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  {baja.nombres} · {ROLES[baja.rol] || baja.rol}
                </p>
              </div>
              <button type="button" onClick={cerrar} className="text-slate-400 hover:text-white p-1" aria-label="Cerrar">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={confirmarBaja} className="p-6 text-xs space-y-4">
              {baja.citasAgendadas > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Este usuario tiene <strong>{baja.citasAgendadas} cita(s) futura(s) agendada(s)</strong>. Al
                    desactivar la cuenta, esas citas se cancelarán automáticamente y se notificará por correo a las
                    personas afectadas.
                  </span>
                </div>
              )}

              <p className="text-slate-500">
                La sesión activa se revocará de inmediato y el usuario no podrá iniciar sesión. Su historial se
                conserva y la cuenta puede reactivarse más adelante.
              </p>

              <div>
                <label className="block font-bold text-oxford-900 mb-1">
                  Motivo de la desactivación (mín. 5 caracteres)
                </label>
                <textarea
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  rows={3}
                  minLength={5}
                  maxLength={255}
                  required
                  placeholder="Ej.: Solicitud del usuario / incumplimiento de normas de uso…"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:border-clinical-600 outline-none"
                />
                <div className="text-[10px] text-slate-400 text-right mt-0.5">{motivo.length}/255</div>
              </div>

              <label className="flex items-start gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmado}
                  onChange={(e) => setConfirmado(e.target.checked)}
                  className="mt-0.5 accent-clinical-600"
                />
                <span>Confirmo que deseo dar de baja lógica a esta cuenta.</span>
              </label>

              {errorModal && (
                <div className="p-3 rounded-xl bg-coral-50 border border-coral-200 text-coral-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorModal}</span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={ocupadoId === baja.id}
                  onClick={cerrar}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!confirmado || motivo.trim().length < 5 || ocupadoId === baja.id}
                  className="px-4 py-2 rounded-xl bg-coral-600 hover:bg-coral-500 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 transition"
                >
                  {ocupadoId === baja.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Desactivar cuenta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
