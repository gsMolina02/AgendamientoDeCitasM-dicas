import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  Phone,
  User,
  UserX,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fechaCorta, fechaLarga, hoyLocal, sumarDias } from '../../utils/fechas';

const ESTADOS_CITA = {
  agendada: { label: 'Agendada', clase: 'bg-clinical-50 text-clinical-700 border-clinical-200' },
  atendida: { label: 'Atendida', clase: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  inasistencia: { label: 'Inasistencia', clase: 'bg-amber-50 text-amber-700 border-amber-200' },
};

function ModalAsistencia({ cita, estadoInicial, onCerrar, onGuardada }) {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [estado, setEstado] = useState(estadoInicial);
  const [observaciones, setObservaciones] = useState('');
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);

  async function guardar(e) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      const d = await api(`/citas/${cita.id}/asistencia`, {
        method: 'PATCH',
        token,
        body: { estado, observaciones: observaciones.trim() || undefined },
      });
      showToast(
        estado === 'atendida'
          ? `Cita de ${cita.paciente?.nombres || 'paciente'} marcada como atendida.`
          : `Se registró inasistencia para ${cita.paciente?.nombres || 'el paciente'}.`,
        'success'
      );
      onGuardada(d.cita);
    } catch (err) {
      setError(err.detalles?.observaciones || err.detalles?.estado || err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-oxford-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white max-w-md w-full rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-3">
          <div>
            <h4 className="font-bold text-sm text-oxford-900">Registrar asistencia</h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {cita.paciente?.nombres} · {cita.hora} – {cita.horaFin}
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

        <form onSubmit={guardar} className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setEstado('atendida')}
              className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                estado === 'atendida'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-500'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" /> Atendida
            </button>
            <button
              type="button"
              onClick={() => setEstado('inasistencia')}
              className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                estado === 'inasistencia'
                  ? 'border-amber-500 bg-amber-50 text-amber-800 ring-1 ring-amber-500'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <UserX className="w-4 h-4" /> Inasistencia
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-oxford-900 mb-1.5">
              Observaciones <span className="font-normal text-slate-400">(opcional)</span>
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder={
                estado === 'atendida'
                  ? 'Ej.: paciente acudió puntual, se indicó control en 30 días…'
                  : 'Ej.: paciente no se presentó ni respondió al teléfono de contacto…'
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-clinical-500/30"
            />
            <div className="flex justify-between mt-1">
              <span className="text-[11px] text-coral-600">{error}</span>
              <span className="text-[10px] text-slate-400">{observaciones.length}/1000</span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onCerrar}
              disabled={enviando}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={enviando}
              className={`px-4 py-2 rounded-xl text-white text-xs font-bold transition flex items-center gap-1.5 disabled:opacity-60 ${
                estado === 'atendida' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              {enviando && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Guardar registro
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ModalCancelarCitaMedico({ cita, onCerrar, onCancelada }) {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);

  async function confirmar(e) {
    e.preventDefault();
    const texto = motivo.trim();
    if (texto.length < 5) {
      setError('Indique el motivo de la cancelación (mínimo 5 caracteres)');
      return;
    }
    setError(null);
    setEnviando(true);
    try {
      await api(`/citas/${cita.id}/cancelar`, {
        method: 'PATCH',
        token,
        body: { motivo: texto },
      });
      showToast(`Cita de ${cita.paciente?.nombres || 'el paciente'} cancelada y turno liberado.`, 'info');
      onCancelada(cita.id);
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
              {cita.paciente?.nombres} · {cita.hora} – {cita.horaFin}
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

        <form onSubmit={confirmar} className="p-5 space-y-4">
          <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3">
            El turno volverá a quedar libre para otros pacientes y se notificará automáticamente por correo al paciente.
          </p>

          <div>
            <label className="block text-xs font-bold text-oxford-900 mb-1.5">Motivo de la cancelación</label>
            <textarea
              rows={3}
              minLength={5}
              maxLength={500}
              required
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej.: El paciente avisó que no podrá asistir / reprogramación de emergencia…"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-coral-500/30"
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
              disabled={enviando || motivo.trim().length < 5}
              className="px-4 py-2 rounded-xl bg-coral-600 hover:bg-coral-500 text-white text-xs font-bold transition flex items-center gap-1.5 disabled:opacity-60"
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

// RF-005: agenda del día/semana del médico y registro de asistencia (atendida / inasistencia).
export default function AgendaMedico() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const hoy = hoyLocal();
  const [inicioRango, setInicioRango] = useState(hoy);
  const [dias, setDias] = useState(null);
  const [fechaActiva, setFechaActiva] = useState(hoy);
  const [verBloquesLibres, setVerBloquesLibres] = useState(false);
  const [modal, setModal] = useState(null); // { cita, estado }
  const [cancelarModal, setCancelarModal] = useState(null); // cita

  const cargar = useCallback(
    async (desde) => {
      setDias(null);
      const hasta = sumarDias(desde, 6);
      try {
        const d = await api(`/calendario/agenda?desde=${desde}&hasta=${hasta}`, { token });
        setDias(d.dias);
        setFechaActiva((actual) => (d.dias.some((x) => x.fecha === actual) ? actual : d.dias[0]?.fecha || desde));
      } catch (e) {
        setDias([]);
        showToast(e.message, 'error');
      }
    },
    [token, showToast]
  );

  useEffect(() => {
    cargar(inicioRango);
  }, [cargar, inicioRango]);

  const diaActual = useMemo(() => (dias || []).find((d) => d.fecha === fechaActiva) || null, [dias, fechaActiva]);

  const resumenDia = useMemo(() => {
    const bloques = diaActual?.bloques || [];
    const citas = bloques.filter((b) => b.cita).map((b) => b.cita);
    return {
      total: citas.length,
      agendadas: citas.filter((c) => c.estado === 'agendada').length,
      atendidas: citas.filter((c) => c.estado === 'atendida').length,
      inasistencias: citas.filter((c) => c.estado === 'inasistencia').length,
      libres: bloques.filter((b) => b.estado === 'libre').length,
    };
  }, [diaActual]);

  const elementos = useMemo(() => {
    const bloques = diaActual?.bloques || [];
    return verBloquesLibres ? bloques : bloques.filter((b) => b.cita);
  }, [diaActual, verBloquesLibres]);

  function alGuardarAsistencia(actualizada) {
    setDias((prev) =>
      (prev || []).map((d) => ({
        ...d,
        bloques: d.bloques.map((b) => (b.cita?.id === actualizada.id ? { ...b, cita: actualizada } : b)),
      }))
    );
    setModal(null);
  }

  function alCancelarCita(citaId) {
    setDias((prev) =>
      (prev || []).map((d) => ({
        ...d,
        bloques: d.bloques.map((b) => (b.cita?.id === citaId ? { ...b, estado: 'libre', cita: null } : b)),
      }))
    );
    setCancelarModal(null);
  }

  const esHoy = fechaActiva === hoy;

  return (
    <div className="bg-white rounded-[26px] border border-stone-200/90 shadow-sm overflow-hidden">
      {/* Cabecera */}
      <div className="p-5 sm:p-6 border-b border-stone-100 bg-[#FBF9F5]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#0B2B26]">Agenda de consultas</h3>
          <p className="text-xs text-stone-500">
            Consulte sus citas programadas, registre asistencia o libere un turno en caso de aviso.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setInicioRango((f) => sumarDias(f, -7))}
            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            title="Semana anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setInicioRango(hoy);
              setFechaActiva(hoy);
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-oxford-900 hover:bg-slate-50"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => setInicioRango((f) => sumarDias(f, 7))}
            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            title="Semana siguiente"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-5">
        {dias === null ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" /> Cargando agenda…
          </div>
        ) : (
          <>
            {/* Selector de días */}
            <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
              {dias.map((d) => {
                const f = fechaCorta(d.fecha);
                const activo = d.fecha === fechaActiva;
                const numCitas = d.bloques.filter((b) => b.cita).length;
                const marcaHoy = d.fecha === hoy;
                return (
                  <button
                    key={d.fecha}
                    type="button"
                    onClick={() => setFechaActiva(d.fecha)}
                    className={`shrink-0 w-[86px] py-2.5 px-2 rounded-xl border text-center transition ${
                      activo
                        ? 'bg-[#0B2B26] border-[#0B2B26] text-white shadow-md shadow-[#0B2B26]/15'
                        : d.atiende
                          ? 'bg-[#FBF8F1] border-stone-200 text-[#0B2B26] hover:border-clinical-500 hover:bg-white'
                          : 'bg-stone-50 border-stone-100 text-stone-400 hover:border-stone-200'
                    }`}
                  >
                    <div className="text-[10px] font-semibold uppercase flex items-center justify-center gap-1">
                      {f.semana}
                      {marcaHoy && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${activo ? 'bg-clinical-400' : 'bg-clinical-600'}`}
                          title="Hoy"
                        />
                      )}
                    </div>
                    <div className="text-lg font-bold leading-tight">{f.dia}</div>
                    <div className={`text-[10px] ${activo ? 'text-clinical-300' : numCitas ? 'text-clinical-700 font-semibold' : 'text-slate-400'}`}>
                      {!d.atiende ? 'Sin horario' : numCitas === 1 ? '1 cita' : `${numCitas} citas`}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Barra de resumen y filtro del día */}
            {diaActual && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div>
                  <h4 className="text-sm font-bold text-oxford-900 flex items-center gap-2">
                    {fechaLarga(diaActual.fecha)}
                    {esHoy && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-clinical-100 text-clinical-800">
                        Hoy
                      </span>
                    )}
                  </h4>
                  {diaActual.atiende && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 mt-1">
                      <span>
                        <strong className="text-oxford-900">{resumenDia.total}</strong> citas
                      </span>
                      <span>
                        <strong className="text-emerald-700">{resumenDia.atendidas}</strong> atendidas
                      </span>
                      <span>
                        <strong className="text-amber-700">{resumenDia.inasistencias}</strong> inasistencias
                      </span>
                      <span>
                        <strong className="text-slate-700">{resumenDia.libres}</strong> turnos libres
                      </span>
                    </div>
                  )}
                </div>

                {diaActual.atiende && (
                  <div className="inline-flex p-0.5 rounded-xl bg-slate-100 border border-slate-200 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setVerBloquesLibres(false)}
                      className={`px-3 py-1.5 rounded-lg text-xs transition ${
                        !verBloquesLibres ? 'bg-white text-oxford-900 font-bold shadow-sm' : 'text-slate-500 hover:text-oxford-900'
                      }`}
                    >
                      Solo citas ({resumenDia.total})
                    </button>
                    <button
                      type="button"
                      onClick={() => setVerBloquesLibres(true)}
                      className={`px-3 py-1.5 rounded-lg text-xs transition ${
                        verBloquesLibres ? 'bg-white text-oxford-900 font-bold shadow-sm' : 'text-slate-500 hover:text-oxford-900'
                      }`}
                    >
                      Todos los bloques ({diaActual.bloques.length})
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Contenido del día */}
            {!diaActual || !diaActual.atiende ? (
              <div className="py-12 flex flex-col items-center text-center gap-2 border border-dashed border-slate-200 rounded-xl">
                <CalendarClock className="w-7 h-7 text-slate-400" />
                <strong className="text-sm font-bold text-oxford-900">Sin atención programada este día</strong>
                <p className="text-xs text-slate-500">Puede habilitar o ajustar sus días laborales desde su horario semanal.</p>
                <button
                  type="button"
                  onClick={() => navigate('/medico/horario')}
                  className="mt-1 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-oxford-900"
                >
                  Configurar mi horario
                </button>
              </div>
            ) : elementos.length === 0 ? (
              <div className="py-12 flex flex-col items-center text-center gap-1.5 border border-dashed border-slate-200 rounded-xl">
                <CalendarDays className="w-7 h-7 text-slate-400" />
                <strong className="text-sm font-bold text-oxford-900">Sin citas agendadas para este día</strong>
                <p className="text-xs text-slate-500">
                  Tiene {resumenDia.libres} turnos disponibles en su jornada.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {elementos.map((bloque) => {
                  if (!bloque.cita) {
                    const reservado = bloque.estado === 'reservado';
                    return (
                      <div
                        key={bloque.hora}
                        className={`rounded-xl border px-4 py-3 flex items-center justify-between text-xs ${
                          reservado
                            ? 'border-amber-200 bg-amber-50/60 text-amber-800'
                            : 'border-slate-200 bg-slate-50/50 text-slate-500'
                        }`}
                      >
                        <span className="font-mono font-bold text-oxford-900">
                          {bloque.hora} – {bloque.horaFin}
                        </span>
                        <span className="font-semibold">
                          {reservado ? 'En proceso de reserva' : 'Turno libre'}
                        </span>
                      </div>
                    );
                  }

                  const { cita } = bloque;
                  const metaEstado = ESTADOS_CITA[cita.estado] || ESTADOS_CITA.agendada;
                  const virtual = cita.modalidad === 'virtual';
                  const yaInicio = new Date(cita.inicio).getTime() <= Date.now();
                  const puedeMarcar = esHoy && cita.estado === 'agendada' && yaInicio;
                  const puedeCancelar = cita.estado === 'agendada' && !yaInicio;

                  return (
                    <article
                      key={cita.id}
                      className="rounded-[22px] bg-[#FBF8F1]/65 hover:bg-white border border-stone-200/90 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-clinical-400/70 hover:shadow-md hover:shadow-[#0B2B26]/[0.05] transition"
                    >
                      <div className="flex items-start gap-4 min-w-0">
                        <div className="shrink-0 px-3.5 py-2.5 rounded-2xl bg-[#0B2B26] text-white text-center shadow-sm">
                          <div className="text-xs font-mono font-bold">{cita.hora}</div>
                          <div className="text-[10px] font-mono text-clinical-300">{cita.horaFin}</div>
                        </div>

                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-oxford-900 flex items-center gap-1.5">
                              <User className="w-3.5 h-3.5 text-clinical-600 shrink-0" />
                              {cita.paciente?.nombres || 'Paciente'}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${metaEstado.clase}`}>
                              {metaEstado.label}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-600">
                              {virtual ? <Video className="w-3 h-3 text-blue-600" /> : <MapPin className="w-3 h-3 text-slate-500" />}
                              {virtual ? 'Virtual' : 'Presencial'}
                            </span>
                          </div>

                          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-4 gap-y-1">
                            {(cita.telefonoContacto || cita.paciente?.telefono) && (
                              <span className="inline-flex items-center gap-1">
                                <Phone className="w-3 h-3 text-slate-400" />
                                {cita.telefonoContacto || cita.paciente.telefono}
                              </span>
                            )}
                            {virtual && cita.estado === 'agendada' && cita.enlaceVideollamada && (
                              <a
                                href={cita.enlaceVideollamada}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-clinical-700 hover:underline"
                              >
                                Abrir videollamada <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>

                          <p className="text-xs text-slate-600">
                            <span className="font-semibold text-slate-700">Motivo:</span> {cita.motivo}
                          </p>

                          {cita.observaciones && (
                            <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                              <span className="font-semibold text-oxford-900">Observaciones:</span> {cita.observaciones}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {puedeMarcar ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setModal({ cita, estado: 'atendida' })}
                              className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition flex items-center gap-1.5"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Atendida
                            </button>
                            <button
                              type="button"
                              onClick={() => setModal({ cita, estado: 'inasistencia' })}
                              className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition flex items-center gap-1.5"
                            >
                              <UserX className="w-3.5 h-3.5" /> Inasistencia
                            </button>
                          </>
                        ) : cita.estado === 'agendada' ? (
                          <>
                            <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              {esHoy ? `Disponible desde las ${cita.hora}` : 'Disponible el día de la cita'}
                            </span>
                            {puedeCancelar && (
                              <button
                                type="button"
                                onClick={() => setCancelarModal(cita)}
                                className="px-3 py-2 rounded-xl bg-coral-50 hover:bg-coral-100 text-coral-600 border border-coral-200 text-xs font-bold transition flex items-center gap-1.5"
                              >
                                <XCircle className="w-3.5 h-3.5" /> Cancelar
                              </button>
                            )}
                          </>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {modal && (
        <ModalAsistencia
          cita={modal.cita}
          estadoInicial={modal.estado}
          onCerrar={() => setModal(null)}
          onGuardada={alGuardarAsistencia}
        />
      )}

      {cancelarModal && (
        <ModalCancelarCitaMedico
          cita={cancelarModal}
          onCerrar={() => setCancelarModal(null)}
          onCancelada={alCancelarCita}
        />
      )}
    </div>
  );
}
