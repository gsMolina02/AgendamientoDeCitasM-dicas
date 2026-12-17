import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CalendarDays,
  CalendarPlus,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  MessagesSquare,
  Stethoscope,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fechaCorta, fechaLarga } from '../../utils/fechas';
import { MapaConsultorio } from '../../components/MapaConsultorio';

const ESTADOS = {
  agendada: { label: 'Agendada', clase: 'bg-clinical-50 text-clinical-700 border-clinical-200' },
  atendida: { label: 'Atendida', clase: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  cancelada: { label: 'Cancelada', clase: 'bg-coral-50 text-coral-600 border-coral-200' },
  inasistencia: { label: 'Inasistencia', clase: 'bg-amber-50 text-amber-700 border-amber-200' },
};

const FILTROS = [
  { id: 'agendada', label: 'Próximas' },
  { id: 'todas', label: 'Todas' },
  { id: 'cancelada', label: 'Canceladas' },
  { id: 'historial', label: 'Historial' },
];

function ModalCancelar({ cita, onCerrar, onConfirmada }) {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    const texto = motivo.trim();
    if (texto.length < 5) {
      setError('Indique el motivo de la cancelación (mínimo 5 caracteres).');
      return;
    }
    setError(null);
    setEnviando(true);
    try {
      const d = await api(`/citas/${cita.id}/cancelar`, {
        method: 'PATCH',
        token,
        body: { motivo: texto },
      });
      showToast('Cita cancelada correctamente. El horario quedó liberado.', 'success');
      onConfirmada(d.cita);
    } catch (err) {
      setError(err.detalles?.motivo || err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-oxford-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white max-w-md w-full rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-3">
          <div>
            <h4 className="font-bold text-sm text-oxford-900">Cancelar cita médica</h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {fechaLarga(cita.fecha)} · {cita.hora} – {cita.horaFin}
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            disabled={enviando}
            className="p-1 rounded-lg text-slate-400 hover:text-oxford-900 hover:bg-slate-100"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={enviar} noValidate className="p-5 space-y-4">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
            <div className="font-bold text-oxford-900">{cita.medico?.nombres}</div>
            <div>Al cancelar, el turno quedará disponible nuevamente y se enviará una notificación por correo.</div>
          </div>

          <div>
            <label className="block text-xs font-bold text-oxford-900 mb-1.5">Motivo de la cancelación</label>
            <textarea
              rows={3}
              maxLength={500}
              value={motivo}
              onChange={(e) => {
                setMotivo(e.target.value);
                setError(null);
              }}
              placeholder="Ej.: surgieron inconvenientes laborales y no podré asistir…"
              className={`w-full rounded-xl border px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-clinical-500/30 ${
                error ? 'border-coral-400' : 'border-slate-200'
              }`}
            />
            <div className="flex justify-between mt-1">
              <span className="text-[11px] text-coral-600">{error}</span>
              <span className="text-[10px] text-slate-400">{motivo.length}/500</span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onCerrar}
              disabled={enviando}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
            >
              Mantener cita
            </button>
            <button
              type="submit"
              disabled={enviando}
              className="px-4 py-2 rounded-xl bg-coral-600 hover:bg-coral-500 disabled:opacity-60 text-white text-xs font-bold transition flex items-center gap-1.5"
            >
              {enviando ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
              Confirmar cancelación
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// RF-009: listado de citas del paciente con cancelación.
export default function MisCitas() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [citas, setCitas] = useState(null);
  const [filtro, setFiltro] = useState('agendada');
  const [porCancelar, setPorCancelar] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const lista = await api('/citas/mias', { token });
      setCitas(lista);
    } catch (e) {
      setCitas([]);
      showToast(e.message, 'error');
    }
  }, [token, showToast]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const conteos = useMemo(() => {
    const lista = citas || [];
    return {
      agendada: lista.filter((c) => c.estado === 'agendada').length,
      todas: lista.length,
      cancelada: lista.filter((c) => c.estado === 'cancelada').length,
      historial: lista.filter((c) => c.estado === 'atendida' || c.estado === 'inasistencia').length,
    };
  }, [citas]);

  const visibles = useMemo(() => {
    const lista = citas || [];
    if (filtro === 'todas') return lista;
    if (filtro === 'historial') return lista.filter((c) => c.estado === 'atendida' || c.estado === 'inasistencia');
    return lista.filter((c) => c.estado === filtro);
  }, [citas, filtro]);

  function alCancelar(actualizada) {
    setCitas((prev) => (prev || []).map((c) => (c.id === actualizada.id ? actualizada : c)));
    setPorCancelar(null);
  }

  return (
    <div className="bg-white rounded-[26px] border border-stone-200/90 shadow-sm overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-stone-100 bg-[#FBF9F5]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#0B2B26]">Mis citas</h3>
          <p className="text-xs text-stone-500">Revise sus consultas programadas, acceda a sus enlaces o cancele un turno.</p>
        </div>

        <div className="inline-flex p-1 rounded-2xl bg-stone-200/60 border border-stone-200/80 self-start sm:self-auto flex-wrap">
          {FILTROS.map((f) => {
            const activo = filtro === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFiltro(f.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs transition flex items-center gap-1.5 ${
                  activo ? 'bg-[#0B2B26] text-white font-bold shadow-sm' : 'text-stone-600 hover:text-[#0B2B26]'
                }`}
              >
                <span>{f.label}</span>
                <span className={`text-[10px] tabular-nums ${activo ? 'text-clinical-300' : 'text-stone-400'}`}>
                  {conteos[f.id]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-5 sm:p-6">
        {citas === null ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" /> Cargando sus citas…
          </div>
        ) : visibles.length === 0 ? (
          <div className="py-12 flex flex-col items-center text-center gap-2">
            <div className="w-11 h-11 rounded-xl bg-slate-50 border border-slate-200 text-slate-400 flex items-center justify-center">
              <CalendarDays className="w-5 h-5" />
            </div>
            <strong className="text-sm font-bold text-oxford-900">No hay citas en esta vista</strong>
            <p className="text-xs text-slate-500 max-w-sm">
              {filtro === 'agendada'
                ? 'Aún no tiene citas agendadas. Puede buscar un médico disponible y reservar un horario.'
                : 'No se encontraron registros para el filtro seleccionado.'}
            </p>
            {filtro === 'agendada' && (
              <button
                type="button"
                onClick={() => navigate('/paciente')}
                className="mt-2 px-4 py-2 rounded-xl bg-clinical-600 hover:bg-clinical-700 text-white text-xs font-bold transition flex items-center gap-1.5"
              >
                <CalendarPlus className="w-3.5 h-3.5" /> Agendar cita
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {visibles.map((cita) => {
              const f = fechaCorta(cita.fecha);
              const metaEstado = ESTADOS[cita.estado] || ESTADOS.agendada;
              const virtual = cita.modalidad === 'virtual';
              const esFutura = new Date(cita.inicio).getTime() > Date.now();
              const puedeGestionar = cita.estado === 'agendada' && esFutura;

              return (
                <article
                  key={cita.id}
                  className="rounded-[22px] bg-[#FBF8F1]/65 hover:bg-white border border-stone-200/90 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-clinical-400/70 hover:shadow-md hover:shadow-[#0B2B26]/[0.05] transition"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <div
                      className={`shrink-0 w-16 py-2.5 rounded-2xl border text-center ${
                        cita.estado === 'agendada'
                          ? 'bg-[#0B2B26] border-[#0B2B26] text-white shadow-sm'
                          : 'bg-stone-100 border-stone-200 text-stone-500'
                      }`}
                    >
                      <div className="text-[10px] font-semibold uppercase">{f.semana}</div>
                      <div className="font-display text-xl font-semibold leading-tight">{f.dia}</div>
                      <div className={`text-[10px] uppercase ${cita.estado === 'agendada' ? 'text-clinical-300' : 'text-stone-400'}`}>
                        {f.mes}
                      </div>
                    </div>

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-oxford-900 flex items-center gap-1.5">
                          <Stethoscope className="w-3.5 h-3.5 text-clinical-600 shrink-0" />
                          {cita.medico?.nombres || 'Médico asignado'}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${metaEstado.clase}`}>
                          {metaEstado.label}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-600">
                          {virtual ? <Video className="w-3 h-3 text-blue-600" /> : <MapPin className="w-3 h-3 text-slate-500" />}
                          {virtual ? 'Virtual' : 'Presencial'}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-semibold text-oxford-900">{fechaLarga(cita.fecha)}</span>
                        <span className="inline-flex items-center gap-1 font-bold text-clinical-700">
                          <Clock className="w-3.5 h-3.5" /> {cita.hora} – {cita.horaFin}
                        </span>
                      </div>

                      <div className="text-xs text-slate-500">
                        {virtual ? (
                          cita.estado === 'agendada' && cita.enlaceVideollamada ? (
                            <a
                              href={cita.enlaceVideollamada}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-clinical-700 hover:underline"
                            >
                              Unirse a la videollamada <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span>Consulta por videollamada</span>
                          )
                        ) : (
                          <div className="space-y-1.5">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              {cita.direccion || 'Dirección por confirmar'}
                            </span>
                            {cita.direccion && <MapaConsultorio direccion={cita.direccion} compacto />}
                          </div>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-600">Motivo:</span> {cita.motivo}
                      </p>

                      {cita.estado === 'cancelada' && cita.motivoCancelacion && (
                        <div className="text-[11px] text-coral-600 bg-coral-50 border border-coral-100 rounded-lg px-2.5 py-1.5 inline-flex items-start gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>
                            <strong>
                              {cita.canceladaPor === 'medico' ? 'Cancelada por el médico:' : 'Motivo de cancelación:'}
                            </strong>{' '}
                            {cita.motivoCancelacion}
                          </span>
                        </div>
                      )}

                      {cita.observaciones && (
                        <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                          <span className="font-semibold text-slate-700">Observaciones:</span> {cita.observaciones}
                        </p>
                      )}
                    </div>
                  </div>

                  {puedeGestionar && (
                    <div className="flex items-center gap-2 shrink-0 md:flex-col lg:flex-row">
                      <button
                        type="button"
                        onClick={() => navigate('/paciente/reprogramar')}
                        className="px-3 py-2 rounded-xl border border-slate-200 hover:border-clinical-400 hover:bg-clinical-50 text-xs font-bold text-oxford-900 hover:text-clinical-700 transition flex items-center gap-1.5"
                      >
                        <MessagesSquare className="w-3.5 h-3.5" /> Reprogramar
                      </button>
                      <button
                        type="button"
                        onClick={() => setPorCancelar(cita)}
                        className="px-3 py-2 rounded-xl bg-coral-50 hover:bg-coral-100 text-coral-600 border border-coral-200 text-xs font-bold transition flex items-center gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Cancelar
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {porCancelar && (
        <ModalCancelar cita={porCancelar} onCerrar={() => setPorCancelar(null)} onConfirmada={alCancelar} />
      )}
    </div>
  );
}
