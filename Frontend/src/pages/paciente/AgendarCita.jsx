import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarCheck,
  CalendarDays,
  Check,
  Clock,
  Loader2,
  MapPin,
  Moon,
  Sun,
  Stethoscope,
  Timer,
  Video,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DIAS_CORTOS, cuentaRegresiva, fechaCorta, fechaLarga } from '../../utils/fechas';
import { MapaConsultorio } from '../../components/MapaConsultorio';

const MODALIDADES = {
  presencial: { label: 'Presencial', icono: MapPin },
  virtual: { label: 'Virtual', icono: Video },
  mixta: { label: 'Presencial o virtual', icono: Stethoscope },
};

const PASOS = ['Médico', 'Horario', 'Datos de la cita'];

function Pasos({ actual }) {
  return (
    <ol className="flex items-center gap-2 text-[11px] font-semibold">
      {PASOS.map((p, i) => {
        const hecho = i < actual;
        const activo = i === actual;
        return (
          <li key={p} className="flex items-center gap-2">
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                hecho
                  ? 'bg-clinical-600 border-clinical-600 text-white'
                  : activo
                    ? 'bg-clinical-50 border-clinical-500 text-clinical-700'
                    : 'bg-white border-slate-200 text-slate-400'
              }`}
            >
              {hecho ? <Check className="w-3.5 h-3.5" /> : i + 1}
            </span>
            <span className={activo ? 'text-oxford-900' : 'text-slate-400 hidden sm:inline'}>{p}</span>
            {i < PASOS.length - 1 && <span className="w-6 sm:w-10 h-px bg-slate-200" />}
          </li>
        );
      })}
    </ol>
  );
}

function Cargando({ texto }) {
  return (
    <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
      <Loader2 className="w-4 h-4 animate-spin" /> {texto}
    </div>
  );
}

// ---------------- Paso 1: elegir médico ----------------
function ListaMedicos({ medicos, onElegir }) {
  if (!medicos.length) {
    return <p className="py-10 text-center text-xs text-slate-500">Por ahora no hay médicos con horarios disponibles.</p>;
  }
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {medicos.map((m) => {
        const Mod = MODALIDADES[m.modalidad] || MODALIDADES.presencial;
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => onElegir(m)}
            className="text-left bg-[#FBF8F1] hover:bg-white rounded-[22px] border border-stone-200/90 p-5 hover:border-clinical-500 hover:shadow-lg hover:shadow-[#0B2B26]/[0.06] transition group flex flex-col justify-between"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#0B2B26] text-clinical-300 flex items-center justify-center font-display font-semibold text-lg shrink-0 shadow-sm">
                {m.nombres.replace(/^(Dra?\.)\s*/i, '').slice(0, 1)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm text-[#0B2B26] group-hover:text-clinical-700">{m.nombres}</div>
                <div className="text-[11px] text-stone-500 truncate mt-0.5">{m.consultorio || 'Medicina General'}</div>
                {m.direccion && (
                  <div className="text-[11px] text-stone-400 flex items-center gap-1 mt-1 truncate">
                    <MapPin className="w-3 h-3 shrink-0" /> {m.direccion}
                  </div>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-4 pt-3.5 border-t border-dashed border-stone-200">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white border border-stone-200 text-[#0B2B26]">
                <Mod.icono className="w-3 h-3 text-clinical-600" /> {Mod.label}
              </span>
              {m.diasAtencion.map((d) => (
                <span key={d} className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E5F4F0] text-[#0B2B26]">
                  {DIAS_CORTOS[d]}
                </span>
              ))}
            </div>
          </button>
        );
      })}
    </div>
  );
}

// ---------------- Paso 2: elegir día y hora ----------------
function SelectorHorario({ dias, fecha, onFecha, onTurno, apartando }) {
  const dia = dias.find((d) => d.fecha === fecha);
  const manana = dia?.bloques.filter((b) => b.hora < '12:00') || [];
  const tarde = dia?.bloques.filter((b) => b.hora >= '12:00') || [];

  const grupo = (titulo, Icono, bloques) =>
    bloques.length > 0 && (
      <div>
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-2">
          <Icono className="w-3.5 h-3.5" /> {titulo}
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">
          {bloques.map((b) => (
            <button
              key={b.inicio}
              type="button"
              disabled={Boolean(apartando)}
              onClick={() => onTurno(b)}
              className="relative py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-oxford-900 hover:border-clinical-500 hover:bg-clinical-50 hover:text-clinical-700 transition disabled:opacity-50"
            >
              {apartando === b.inicio ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : b.hora}
              {b.modalidad !== 'mixta' && (
                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-white border border-slate-200 flex items-center justify-center">
                  {b.modalidad === 'virtual' ? <Video className="w-2.5 h-2.5 text-blue-600" /> : <MapPin className="w-2.5 h-2.5 text-slate-500" />}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    );

  return (
    <div className="space-y-5">
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {dias.map((d) => {
          const f = fechaCorta(d.fecha);
          const libres = d.bloques.length;
          const activo = d.fecha === fecha;
          return (
            <button
              key={d.fecha}
              type="button"
              disabled={!libres}
              onClick={() => onFecha(d.fecha)}
              className={`shrink-0 w-[68px] py-2.5 rounded-xl border text-center transition ${
                activo
                  ? 'bg-oxford-900 border-oxford-900 text-white'
                  : libres
                    ? 'bg-white border-slate-200 text-oxford-900 hover:border-clinical-400'
                    : 'bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed'
              }`}
            >
              <div className="text-[10px] font-semibold uppercase">{f.semana}</div>
              <div className="text-lg font-bold leading-tight">{f.dia}</div>
              <div className={`text-[10px] ${activo ? 'text-clinical-300' : libres ? 'text-clinical-600' : ''}`}>
                {libres ? `${libres} libres` : f.mes}
              </div>
            </button>
          );
        })}
      </div>

      {dia && dia.bloques.length > 0 ? (
        <div className="space-y-5">
          <h4 className="text-sm font-bold text-oxford-900">{fechaLarga(dia.fecha)}</h4>
          {grupo('Mañana', Sun, manana)}
          {grupo('Tarde', Moon, tarde)}
          <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <Timer className="w-3.5 h-3.5" /> Al elegir un horario lo apartamos para usted durante unos minutos mientras completa sus datos.
          </p>
        </div>
      ) : (
        <p className="py-8 text-center text-xs text-slate-500">No hay horarios libres en las próximas dos semanas.</p>
      )}
    </div>
  );
}

// ---------------- Paso 3: datos y confirmación ----------------
function FormularioCita({ medico, reserva, segundos, form, errores, enviando, onCambio, onConfirmar, onCancelar }) {
  const urgente = segundos <= 60;
  const opciones = reserva.modalidad === 'mixta' ? ['presencial', 'virtual'] : [reserva.modalidad];

  return (
    <form onSubmit={onConfirmar} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-5">
        <div>
          <label className="block text-xs font-bold text-oxford-900 mb-1.5">Motivo de la consulta</label>
          <textarea
            name="motivo"
            rows={4}
            maxLength={500}
            value={form.motivo}
            onChange={onCambio}
            placeholder="Ej.: control de presión arterial, dolor de cabeza frecuente…"
            className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-clinical-500/30 ${
              errores.motivo ? 'border-coral-400' : 'border-slate-200'
            }`}
          />
          <div className="flex justify-between mt-1">
            <span className="text-[11px] text-coral-600">{errores.motivo}</span>
            <span className="text-[10px] text-slate-400">{form.motivo.length}/500</span>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-oxford-900 mb-1.5">Teléfono de contacto</label>
          <input
            name="telefonoContacto"
            inputMode="numeric"
            maxLength={10}
            value={form.telefonoContacto}
            onChange={onCambio}
            placeholder="0991234567"
            className={`w-full sm:w-64 rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-clinical-500/30 ${
              errores.telefonoContacto ? 'border-coral-400' : 'border-slate-200'
            }`}
          />
          {errores.telefonoContacto && <p className="text-[11px] text-coral-600 mt-1">{errores.telefonoContacto}</p>}
        </div>

        <div>
          <span className="block text-xs font-bold text-oxford-900 mb-1.5">Modalidad</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {opciones.map((m) => {
              const Mod = MODALIDADES[m];
              const activo = form.modalidad === m;
              return (
                <label
                  key={m}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                    activo ? 'border-clinical-500 bg-clinical-50' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <input type="radio" name="modalidad" value={m} checked={activo} onChange={onCambio} className="mt-0.5 accent-clinical-600" />
                  <div>
                    <div className="text-xs font-bold text-oxford-900 flex items-center gap-1.5">
                      <Mod.icono className="w-3.5 h-3.5" /> {Mod.label}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {m === 'virtual' ? 'Recibirá el enlace de videollamada por correo.' : medico.direccion || 'En el consultorio del médico.'}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
          {errores.modalidad && <p className="text-[11px] text-coral-600 mt-1">{errores.modalidad}</p>}
        </div>
      </div>

      <aside className="lg:col-span-5 space-y-4 lg:sticky lg:top-24">
        <div
          className={`rounded-xl p-4 border flex items-center gap-3 ${
            urgente ? 'bg-coral-50 border-coral-200 text-coral-600' : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          <Timer className={`w-5 h-5 shrink-0 ${urgente ? 'animate-pulse' : ''}`} />
          <div className="flex-1 text-[11px] leading-snug">
            <strong className="block text-xs">Horario apartado</strong>
            Complete el formulario antes de que termine el tiempo.
          </div>
          <span className="font-mono text-xl font-bold tabular-nums">{cuentaRegresiva(segundos)}</span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wide">Resumen</h4>
          <div className="flex items-center gap-3">
            <CalendarDays className="w-4 h-4 text-clinical-600" />
            <div className="text-sm font-bold text-oxford-900">{fechaLarga(reserva.fecha)}</div>
          </div>
          <div className="flex items-center gap-3">
            <Clock className="w-4 h-4 text-clinical-600" />
            <div className="text-sm text-oxford-900">
              {reserva.hora} – {reserva.horaFin}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Stethoscope className="w-4 h-4 text-clinical-600" />
            <div className="text-sm text-oxford-900">{medico.nombres}</div>
          </div>
          <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
            <button
              type="submit"
              disabled={enviando}
              className="w-full py-2.5 rounded-xl bg-clinical-600 hover:bg-clinical-700 text-white text-sm font-bold transition disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {enviando ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarCheck className="w-4 h-4" />} Confirmar cita
            </button>
            <button
              type="button"
              onClick={onCancelar}
              disabled={enviando}
              className="w-full py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-oxford-900 hover:bg-slate-50 transition"
            >
              Elegir otro horario
            </button>
          </div>
        </div>
      </aside>
    </form>
  );
}

// ---------------- Cita agendada ----------------
function CitaConfirmada({ cita, onOtra, onVerCitas }) {
  const virtual = cita.modalidad === 'virtual';
  return (
    <div className="max-w-lg mx-auto text-center py-6">
      <div className="w-14 h-14 rounded-full bg-clinical-100 text-clinical-700 flex items-center justify-center mx-auto mb-4">
        <Check className="w-7 h-7" />
      </div>
      <h3 className="text-lg font-bold text-oxford-900">¡Cita agendada!</h3>
      <p className="text-xs text-slate-500 mt-1">Le enviamos la confirmación a su correo electrónico.</p>

      <div className="mt-6 text-left bg-slate-50 rounded-xl border border-slate-200 p-5 space-y-3 text-sm">
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Fecha</span>
          <strong className="text-oxford-900">{fechaLarga(cita.fecha)}</strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Hora</span>
          <strong className="text-oxford-900">
            {cita.hora} – {cita.horaFin}
          </strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">Médico</span>
          <strong className="text-oxford-900">{cita.medico?.nombres}</strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500">{virtual ? 'Videollamada' : 'Dirección'}</span>
          {virtual ? (
            <a href={cita.enlaceVideollamada} target="_blank" rel="noreferrer" className="font-bold text-clinical-700 hover:underline truncate">
              Abrir enlace
            </a>
          ) : (
            <strong className="text-oxford-900 text-right">{cita.direccion || 'Por confirmar'}</strong>
          )}
        </div>
        {!virtual && cita.direccion && (
          <div className="pt-2 border-t border-slate-200">
            <MapaConsultorio direccion={cita.direccion} abiertoInicial compacto />
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-col sm:flex-row gap-2 justify-center">
        <button type="button" onClick={onVerCitas} className="px-5 py-2.5 rounded-xl bg-oxford-900 text-white text-xs font-bold hover:bg-oxford-800">
          Ver mis citas
        </button>
        <button type="button" onClick={onOtra} className="px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-oxford-900 hover:bg-slate-50">
          Agendar otra cita
        </button>
      </div>
    </div>
  );
}

// ---------------- Pantalla principal ----------------
// RF-002 (agendar cita) y RF-015 (bloqueo preventivo del turno con cuenta regresiva).
export default function AgendarCita() {
  const { token, usuario } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [medicos, setMedicos] = useState(null);
  const [medico, setMedico] = useState(null);
  const [dias, setDias] = useState(null);
  const [fecha, setFecha] = useState(null);
  const [apartando, setApartando] = useState(null);
  const [reserva, setReserva] = useState(null);
  const [segundos, setSegundos] = useState(0);
  const [form, setForm] = useState({ motivo: '', telefonoContacto: '', modalidad: '' });
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [cita, setCita] = useState(null);

  // Guarda la reserva activa para liberarla si el paciente abandona la pantalla.
  const reservaRef = useRef(null);
  useEffect(() => {
    reservaRef.current = reserva;
  }, [reserva]);
  useEffect(
    () => () => {
      if (reservaRef.current) api(`/citas/reservas/${reservaRef.current.id}`, { method: 'DELETE', token }).catch(() => {});
    },
    [token]
  );

  useEffect(() => {
    api('/medicos', { token })
      .then(setMedicos)
      .catch((e) => {
        setMedicos([]);
        showToast(e.message, 'error');
      });
  }, [token, showToast]);

  const cargarDisponibilidad = useCallback(
    async (m, mantenerFecha) => {
      setDias(null);
      try {
        const d = await api(`/medicos/${m.id}/disponibilidad`, { token });
        setDias(d.dias);
        setFecha((actual) => {
          const sigue = mantenerFecha && d.dias.find((x) => x.fecha === actual && x.bloques.length);
          return sigue ? actual : d.dias.find((x) => x.bloques.length)?.fecha || d.dias[0]?.fecha || null;
        });
      } catch (e) {
        setDias([]);
        showToast(e.message, 'error');
      }
    },
    [token, showToast]
  );

  function elegirMedico(m) {
    setMedico(m);
    cargarDisponibilidad(m, false);
  }

  const terminarReserva = useCallback(
    (mensaje) => {
      setReserva(null);
      if (mensaje) showToast(mensaje, 'error');
      if (medico) cargarDisponibilidad(medico, true);
    },
    [medico, cargarDisponibilidad, showToast]
  );

  // Cuenta regresiva de la reserva temporal.
  useEffect(() => {
    if (!reserva) return undefined;
    const tick = () => {
      const s = Math.round((reserva.vence - Date.now()) / 1000);
      setSegundos(s);
      if (s <= 0) terminarReserva('El tiempo para confirmar terminó y el horario fue liberado. Elija nuevamente.');
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [reserva, terminarReserva]);

  async function elegirTurno(bloque) {
    setApartando(bloque.inicio);
    try {
      const r = await api('/citas/reservas', { method: 'POST', token, body: { medicoId: medico.id, inicio: bloque.inicio } });
      setReserva({
        ...r,
        fecha: fecha,
        hora: bloque.hora,
        horaFin: bloque.horaFin,
        vence: Date.now() + r.segundosRestantes * 1000, // reloj local: evita desfases con el servidor
      });
      setForm((f) => ({
        motivo: f.motivo,
        telefonoContacto: f.telefonoContacto || usuario?.telefono || '',
        modalidad: r.modalidad === 'mixta' ? (f.modalidad || 'presencial') : r.modalidad,
      }));
      setErrores({});
    } catch (e) {
      showToast(e.message, 'error');
      if (e.status === 409 || e.status === 400) cargarDisponibilidad(medico, true);
    } finally {
      setApartando(null);
    }
  }

  async function cancelarReserva() {
    const r = reserva;
    setReserva(null);
    if (r) await api(`/citas/reservas/${r.id}`, { method: 'DELETE', token }).catch(() => {});
    cargarDisponibilidad(medico, true);
  }

  function cambiar(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: name === 'telefonoContacto' ? value.replace(/\D/g, '') : value }));
    setErrores((x) => ({ ...x, [name]: undefined }));
  }

  async function confirmar(e) {
    e.preventDefault();
    const nuevos = {};
    if (form.motivo.trim().length < 5) nuevos.motivo = 'Describa el motivo de la consulta (mínimo 5 caracteres).';
    if (!/^\d{7,10}$/.test(form.telefonoContacto)) nuevos.telefonoContacto = 'Ingrese un teléfono válido (7 a 10 dígitos).';
    if (!form.modalidad) nuevos.modalidad = 'Seleccione una modalidad.';
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;

    setEnviando(true);
    try {
      const d = await api('/citas', { method: 'POST', token, body: { reservaId: reserva.id, ...form, motivo: form.motivo.trim() } });
      setReserva(null);
      setCita(d.cita);
      setForm({ motivo: '', telefonoContacto: '', modalidad: '' });
      showToast('Cita agendada correctamente.', 'success');
    } catch (err) {
      if (err.status === 400 && Object.keys(err.detalles).length) setErrores(err.detalles);
      else if (err.status === 410 || err.status === 409) terminarReserva(err.message);
      else showToast(err.message, 'error');
    } finally {
      setEnviando(false);
    }
  }

  function reiniciar() {
    setCita(null);
    setMedico(null);
    setDias(null);
  }

  const paso = reserva ? 2 : medico ? 1 : 0;

  return (
    <div className="bg-white rounded-[26px] border border-stone-200/90 shadow-sm overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FBF9F5]/60">
        <div className="flex items-center gap-3">
          {medico && !cita && (
            <button
              type="button"
              onClick={reserva ? cancelarReserva : reiniciar}
              className="p-2 rounded-xl text-stone-500 hover:text-[#0B2B26] hover:bg-stone-100"
              title="Volver"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <h3 className="font-display text-lg font-semibold text-[#0B2B26]">Agendar cita</h3>
            <p className="text-xs text-stone-500">
              {cita ? 'Su cita quedó registrada.' : medico ? medico.nombres : 'Seleccione el médico con quien desea atenderse.'}
            </p>
          </div>
        </div>
        {!cita && <Pasos actual={paso} />}
      </div>

      <div className="p-5 sm:p-6">
        {cita ? (
          <CitaConfirmada cita={cita} onOtra={reiniciar} onVerCitas={() => navigate('/paciente/citas')} />
        ) : reserva ? (
          <FormularioCita
            medico={medico}
            reserva={reserva}
            segundos={segundos}
            form={form}
            errores={errores}
            enviando={enviando}
            onCambio={cambiar}
            onConfirmar={confirmar}
            onCancelar={cancelarReserva}
          />
        ) : medico ? (
          dias === null ? (
            <Cargando texto="Buscando horarios disponibles…" />
          ) : (
            <SelectorHorario dias={dias} fecha={fecha} onFecha={setFecha} onTurno={elegirTurno} apartando={apartando} />
          )
        ) : medicos === null ? (
          <Cargando texto="Cargando médicos…" />
        ) : (
          <ListaMedicos medicos={medicos} onElegir={elegirMedico} />
        )}
      </div>
    </div>
  );
}
