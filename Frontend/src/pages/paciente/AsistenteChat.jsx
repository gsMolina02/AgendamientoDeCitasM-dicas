import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CalendarDays, MapPin, MessagesSquare, RotateCcw, SendHorizontal, Video } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fechaCorta, fechaLarga } from '../../utils/fechas';

const SUGERENCIAS = ['Quiero mover mi cita a otro día', '¿Qué horarios hay la próxima semana en la mañana?', '¿Qué citas tengo agendadas?'];
const MAX_HISTORIAL = 20;

function Burbuja({ rol, texto }) {
  const paciente = rol === 'paciente';
  return (
    <div className={`flex ${paciente ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] sm:max-w-[75%] px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-line shadow-sm ${
          paciente
            ? 'bg-[#0B2B26] text-white rounded-br-sm'
            : 'bg-[#F4F1EA] border border-stone-200/80 text-[#0B2B26] rounded-bl-sm'
        }`}
      >
        {texto}
      </div>
    </div>
  );
}

function Escribiendo() {
  return (
    <div className="flex">
      <div className="px-4 py-3 rounded-2xl rounded-bl-sm bg-slate-100 flex gap-1" aria-label="Escribiendo">
        {[0, 150, 300].map((d) => (
          <span key={d} className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-pulse" style={{ animationDelay: `${d}ms` }} />
        ))}
      </div>
    </div>
  );
}

function ProximasCitas({ citas, resaltadas }) {
  if (citas === null) return <p className="text-xs text-slate-400 py-4">Cargando…</p>;
  if (!citas.length) return <p className="text-xs text-slate-500 py-4">No tiene citas agendadas.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {citas.map((c) => {
        const f = fechaCorta(c.fecha);
        const nueva = resaltadas.includes(c.id);
        return (
          <li key={c.id} className="py-3 flex items-center gap-3">
            <div className={`w-11 text-center rounded-lg border py-1 shrink-0 ${nueva ? 'border-clinical-300 bg-clinical-50' : 'border-slate-200'}`}>
              <div className="text-[10px] uppercase text-slate-500 leading-tight">{f.mes}</div>
              <div className="text-base font-bold text-oxford-900 leading-tight">{f.dia}</div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-oxford-900">
                {f.semana} · {c.hora}
              </div>
              <div className="text-xs text-slate-500 truncate flex items-center gap-1">
                {c.modalidad === 'virtual' ? <Video className="w-3 h-3 shrink-0" /> : <MapPin className="w-3 h-3 shrink-0" />}
                {c.medico?.nombres}
              </div>
            </div>
            {nueva && <span className="text-[10px] font-semibold text-clinical-700">Actualizada</span>}
          </li>
        );
      })}
    </ul>
  );
}

// RF-011: re-agendamiento de citas conversando con el asistente virtual.
export default function AsistenteChat() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [estado, setEstado] = useState('cargando'); // cargando | activo | no-disponible
  const [mensajes, setMensajes] = useState([]);
  const [texto, setTexto] = useState('');
  const [pensando, setPensando] = useState(false);
  const [citas, setCitas] = useState(null);
  const [resaltadas, setResaltadas] = useState([]);
  const [antelacion, setAntelacion] = useState(null);
  const listaRef = useRef(null);
  const inputRef = useRef(null);

  const cargarCitas = useCallback(() => {
    api('/citas/mias?estado=agendada&desde=hoy', { token })
      .then(setCitas)
      .catch(() => setCitas([]));
  }, [token]);

  const iniciar = useCallback(() => {
    setEstado('cargando');
    setResaltadas([]);
    api('/agente', { token })
      .then((d) => {
        setMensajes([{ rol: 'asistente', texto: d.mensaje }]);
        setAntelacion(d.horasMinimasAntelacion ?? null);
        setEstado(d.activo ? 'activo' : 'no-disponible');
      })
      .catch(() => {
        setMensajes([]);
        setEstado('no-disponible');
      });
  }, [token]);

  useEffect(() => {
    iniciar();
    cargarCitas();
  }, [iniciar, cargarCitas]);

  useEffect(() => {
    const el = listaRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [mensajes, pensando]);

  async function enviar(contenido) {
    const mensaje = contenido.trim();
    if (!mensaje || pensando) return;
    const historial = mensajes.filter((m) => !m.error).slice(-MAX_HISTORIAL); // los avisos de error no se envían al agente
    setMensajes((m) => [...m, { rol: 'paciente', texto: mensaje }]);
    setTexto('');
    setPensando(true);
    try {
      const d = await api('/agente/mensaje', { method: 'POST', token, body: { mensaje, historial } });
      setMensajes((m) => [...m, { rol: 'asistente', texto: d.respuesta }]);
      if (d.citasReagendadas?.length) {
        setResaltadas((r) => [...r, ...d.citasReagendadas.map((c) => c.id)]);
        cargarCitas();
        showToast('Su cita fue reprogramada. Le enviamos la confirmación por correo.', 'success');
      }
    } catch (e) {
      if (e.detalles?.fallback) setEstado('no-disponible');
      setMensajes((m) => [...m, { rol: 'asistente', texto: e.message, error: true }]);
    } finally {
      setPensando(false);
      inputRef.current?.focus();
    }
  }

  const soloSaludo = mensajes.length <= 1;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-8 bg-white rounded-[26px] border border-stone-200/90 shadow-sm flex flex-col h-[620px] max-h-[75vh] overflow-hidden">
        <header className="px-5 py-4 bg-[#0B2B26] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/10 border border-white/15 text-clinical-300 flex items-center justify-center">
              <MessagesSquare className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-base text-white">Asistente de reprogramación</h2>
              <p className="text-[11px] text-clinical-200/90 flex items-center gap-1.5">
                {estado === 'activo' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
                {estado === 'activo' ? 'Asistente IA disponible' : estado === 'cargando' ? 'Conectando…' : 'Asistente no disponible'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={iniciar}
            disabled={pensando}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-clinical-200 bg-white/10 hover:bg-white/15 border border-white/10 disabled:opacity-40 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Nueva conversación
          </button>
        </header>

        <div ref={listaRef} className="flex-1 overflow-y-auto px-5 py-5 space-y-3">
          {mensajes.map((m, i) => (
            <Burbuja key={i} rol={m.rol} texto={m.texto} />
          ))}
          {pensando && <Escribiendo />}
          {estado === 'activo' && soloSaludo && !pensando && (
            <div className="flex flex-wrap gap-2 pt-1">
              {SUGERENCIAS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => enviar(s)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:border-clinical-400 hover:text-clinical-700"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        {estado === 'no-disponible' ? (
          <div className="m-4 p-4 rounded-lg bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <p className="flex-1 text-xs text-amber-900">
              En este momento no es posible reprogramar por este medio. Puede cancelar su cita en Mis citas y elegir un nuevo horario.
            </p>
            <button
              type="button"
              onClick={() => navigate('/paciente')}
              className="px-4 py-2 rounded-lg bg-oxford-900 text-white text-xs font-semibold hover:bg-oxford-800 shrink-0"
            >
              Agendar cita
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              enviar(texto);
            }}
            className="p-4 border-t border-slate-200 flex items-center gap-2"
          >
            <input
              ref={inputRef}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              maxLength={2000}
              disabled={estado !== 'activo'}
              placeholder="Escriba su mensaje"
              aria-label="Mensaje"
              className="flex-1 rounded-lg border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:border-clinical-500 focus:ring-2 focus:ring-clinical-500/20 disabled:bg-slate-50"
            />
            <button
              type="submit"
              disabled={!texto.trim() || pensando || estado !== 'activo'}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-clinical-600 text-white text-sm font-semibold hover:bg-clinical-700 disabled:opacity-40 transition"
            >
              Enviar <SendHorizontal className="w-4 h-4" />
            </button>
          </form>
        )}
      </section>

      <aside className="lg:col-span-4 bg-[#FBF8F1] rounded-[26px] border border-stone-200/90 shadow-sm p-6">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-display text-base font-semibold text-[#0B2B26] flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-clinical-600" /> Sus próximas citas
          </h3>
        </div>
        <ProximasCitas citas={citas} resaltadas={resaltadas} />
        <p className="text-xs text-stone-500 mt-4 pt-4 border-t border-dashed border-stone-300">
          {antelacion ? `Las citas pueden reprogramarse con al menos ${antelacion} horas de anticipación.` : 'Las citas pueden reprogramarse con anticipación.'}
          {citas?.[0] && ` Su próxima cita es el ${fechaLarga(citas[0].fecha).toLowerCase()}.`}
        </p>
      </aside>
    </div>
  );
}
