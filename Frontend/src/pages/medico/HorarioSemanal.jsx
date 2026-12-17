import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeft, Loader2, MapPin, RotateCcw, Save, Stethoscope, Video } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DIAS, esHora, fechaLarga, generarBloques } from '../../utils/fechas';

const ORDEN = [1, 2, 3, 4, 5, 6, 0]; // lunes primero
const INICIALES = { 0: 'D', 1: 'L', 2: 'M', 3: 'X', 4: 'J', 5: 'V', 6: 'S' };
const DURACIONES = [15, 20, 30, 45, 60];
const DESCANSOS = [0, 5, 10, 15];
const MODALIDADES = [
  { valor: 'presencial', titulo: 'Presencial', detalle: 'En el consultorio', icono: MapPin },
  { valor: 'virtual', titulo: 'Virtual', detalle: 'Por videollamada', icono: Video },
  { valor: 'mixta', titulo: 'Ambas', detalle: 'El paciente elige', icono: Stethoscope },
];

const POR_DEFECTO = {
  horaInicio: '08:00',
  horaFin: '16:00',
  duracionMin: 30,
  descansoMin: 0,
  conAlmuerzo: true,
  almuerzoInicio: '12:00',
  almuerzoFin: '13:00',
  modalidad: 'presencial',
};

const aMin = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
const clave = (c) => JSON.stringify([c.horaInicio, c.horaFin, c.duracionMin, c.descansoMin, c.conAlmuerzo && c.almuerzoInicio, c.conAlmuerzo && c.almuerzoFin, c.modalidad]);
const bloquesDe = (c) => generarBloques({ ...c, almuerzoInicio: c.conAlmuerzo ? c.almuerzoInicio : null, almuerzoFin: c.conAlmuerzo ? c.almuerzoFin : null });
const nombreDia = (d) => DIAS[d].toLowerCase();

function desdeServidor(d) {
  return {
    horaInicio: d.horaInicio,
    horaFin: d.horaFin,
    duracionMin: Number(d.duracionMin),
    descansoMin: Number(d.descansoMin) || 0,
    conAlmuerzo: Boolean(d.almuerzoInicio),
    almuerzoInicio: d.almuerzoInicio || POR_DEFECTO.almuerzoInicio,
    almuerzoFin: d.almuerzoFin || POR_DEFECTO.almuerzoFin,
    modalidad: d.modalidad,
  };
}

// El horario general es el que más se repite; los días distintos quedan como horario propio.
function estadoInicial(guardados) {
  if (!guardados.length) return { activos: [], general: { ...POR_DEFECTO }, propios: {} };
  const configs = guardados.map((d) => ({ dia: d.diaSemana, config: desdeServidor(d) }));
  const conteo = {};
  configs.forEach(({ config }) => {
    conteo[clave(config)] = (conteo[clave(config)] || 0) + 1;
  });
  const masComun = Object.entries(conteo).sort((a, b) => b[1] - a[1])[0][0];
  const general = configs.find(({ config }) => clave(config) === masComun).config;
  const propios = Object.fromEntries(configs.filter(({ config }) => clave(config) !== masComun).map(({ dia, config }) => [dia, config]));
  return { activos: configs.map((c) => c.dia), general, propios };
}

// Misma validación que el backend (RF-004 excepción 3.1), para avisar antes de guardar.
function validar(c) {
  const e = [];
  if (!esHora(c.horaInicio) || !esHora(c.horaFin)) return ['Indique la hora de inicio y de fin de la jornada.'];
  if (aMin(c.horaFin) <= aMin(c.horaInicio)) e.push('La hora de salida debe ser posterior a la de entrada.');
  if (c.conAlmuerzo) {
    if (!esHora(c.almuerzoInicio) || !esHora(c.almuerzoFin)) e.push('Indique el horario de almuerzo.');
    else if (aMin(c.almuerzoFin) <= aMin(c.almuerzoInicio)) e.push('El almuerzo debe terminar después de empezar.');
    else if (aMin(c.almuerzoInicio) < aMin(c.horaInicio) || aMin(c.almuerzoFin) > aMin(c.horaFin))
      e.push('El almuerzo debe estar dentro de la jornada.');
  }
  if (!e.length && bloquesDe(c).length === 0) e.push('Con este horario no alcanza para ninguna consulta.');
  return e;
}

const campoHora =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-oxford-900 focus:outline-none focus:border-clinical-500 focus:ring-2 focus:ring-clinical-500/20 disabled:bg-slate-50 disabled:text-slate-400';

function Pregunta({ titulo, ayuda, children }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-2 md:gap-6 py-5 border-t border-slate-100 first:border-t-0 first:pt-0">
      <div>
        <div className="text-sm font-medium text-oxford-900">{titulo}</div>
        {ayuda && <div className="text-xs text-slate-500 mt-0.5">{ayuda}</div>}
      </div>
      <div>{children}</div>
    </div>
  );
}

function Opciones({ valores, valor, onChange, texto }) {
  return (
    <div className="inline-flex flex-wrap rounded-lg border border-slate-300 overflow-hidden">
      {valores.map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={`px-4 py-2 text-sm border-r border-slate-300 last:border-r-0 transition ${
            Number(valor) === v ? 'bg-oxford-900 text-white font-medium' : 'bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          {texto(v)}
        </button>
      ))}
    </div>
  );
}

function FormularioJornada({ config, onCambio, errores }) {
  const set = (k) => (v) => onCambio({ ...config, [k]: v });
  return (
    <div>
      <Pregunta titulo="Jornada" ayuda="Hora en que atiende al primer y al último paciente.">
        <div className="flex items-center gap-2">
          <input type="time" value={config.horaInicio} onChange={(e) => set('horaInicio')(e.target.value)} className={campoHora} aria-label="Hora de entrada" />
          <span className="text-sm text-slate-500">hasta</span>
          <input type="time" value={config.horaFin} onChange={(e) => set('horaFin')(e.target.value)} className={campoHora} aria-label="Hora de salida" />
        </div>
      </Pregunta>

      <Pregunta titulo="Duración de cada consulta">
        <Opciones valores={DURACIONES} valor={config.duracionMin} onChange={set('duracionMin')} texto={(v) => `${v} min`} />
      </Pregunta>

      <Pregunta titulo="Tiempo entre pacientes" ayuda="Minutos libres después de cada consulta.">
        <Opciones valores={DESCANSOS} valor={config.descansoMin} onChange={set('descansoMin')} texto={(v) => (v ? `${v} min` : 'Ninguno')} />
      </Pregunta>

      <Pregunta titulo="Almuerzo" ayuda="Durante este tiempo no se agendan citas.">
        <label className="inline-flex items-center gap-3 cursor-pointer">
          <input type="checkbox" checked={config.conAlmuerzo} onChange={(e) => set('conAlmuerzo')(e.target.checked)} className="sr-only peer" />
          <span className="relative w-10 h-6 rounded-full bg-slate-300 peer-checked:bg-clinical-600 transition after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-4" />
          <span className="text-sm text-slate-700">{config.conAlmuerzo ? 'Sí, hago una pausa' : 'No hago pausa'}</span>
        </label>
        {config.conAlmuerzo && (
          <div className="flex items-center gap-2 mt-3">
            <span className="text-sm text-slate-500">De</span>
            <input type="time" value={config.almuerzoInicio} onChange={(e) => set('almuerzoInicio')(e.target.value)} className={campoHora} aria-label="Inicio del almuerzo" />
            <span className="text-sm text-slate-500">a</span>
            <input type="time" value={config.almuerzoFin} onChange={(e) => set('almuerzoFin')(e.target.value)} className={campoHora} aria-label="Fin del almuerzo" />
          </div>
        )}
      </Pregunta>

      <Pregunta titulo="Tipo de atención">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {MODALIDADES.map((m) => {
            const activo = config.modalidad === m.valor;
            return (
              <button
                key={m.valor}
                type="button"
                onClick={() => set('modalidad')(m.valor)}
                className={`text-left p-3 rounded-lg border transition ${
                  activo ? 'border-clinical-600 bg-clinical-50 ring-1 ring-clinical-600' : 'border-slate-300 hover:border-slate-400'
                }`}
              >
                <m.icono className={`w-4 h-4 mb-1.5 ${activo ? 'text-clinical-700' : 'text-slate-400'}`} />
                <div className="text-sm font-medium text-oxford-900">{m.titulo}</div>
                <div className="text-xs text-slate-500">{m.detalle}</div>
              </button>
            );
          })}
        </div>
      </Pregunta>

      {errores.length > 0 && (
        <div className="mt-2 p-3 rounded-lg bg-coral-50 border border-coral-200">
          {errores.map((e) => (
            <p key={e} className="text-sm text-coral-600">
              {e}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

// Vista previa: así verán los pacientes la jornada.
function VistaPrevia({ titulo, config }) {
  if (!config) {
    return <p className="text-sm text-slate-500">Seleccione al menos un día de atención para ver la vista previa.</p>;
  }
  const bloques = bloquesDe(config);
  const almuerzoEn = config.conAlmuerzo ? bloques.findIndex((b) => b.inicio >= config.almuerzoFin) : -1;
  return (
    <div>
      <h3 className="text-sm font-semibold text-oxford-900">{titulo}</h3>
      <p className="text-xs text-slate-500 mb-4">
        {bloques.length} {bloques.length === 1 ? 'consulta' : 'consultas'} de {config.duracionMin} minutos
      </p>
      <div className="grid grid-cols-3 gap-1.5 max-h-[460px] overflow-y-auto">
        {bloques.map((b, i) => (
          <FragmentoBloque key={b.inicio} bloque={b} almuerzo={i === almuerzoEn ? config : null} />
        ))}
      </div>
    </div>
  );
}

function FragmentoBloque({ bloque, almuerzo }) {
  return (
    <>
      {almuerzo && (
        <div className="col-span-3 my-1 py-1.5 text-center text-xs text-amber-800 bg-amber-50 border border-dashed border-amber-200 rounded-md">
          Almuerzo · {almuerzo.almuerzoInicio} a {almuerzo.almuerzoFin}
        </div>
      )}
      <span className="text-center py-1.5 rounded-md bg-slate-50 border border-slate-200 text-xs text-oxford-900 tabular-nums">{bloque.inicio}</span>
    </>
  );
}

// RF-004: configuración del calendario laboral del médico.
export default function HorarioSemanal() {
  const { token } = useAuth();
  const { showToast } = useToast();

  const [original, setOriginal] = useState(null);
  const [activos, setActivos] = useState([]);
  const [general, setGeneral] = useState(POR_DEFECTO);
  const [propios, setPropios] = useState({});
  const [editando, setEditando] = useState('general'); // 'general' o número de día
  const [erroresServidor, setErroresServidor] = useState({});
  const [conflicto, setConflicto] = useState(null);
  const [guardando, setGuardando] = useState(false);

  function aplicar(estado) {
    setActivos(estado.activos);
    setGeneral(estado.general);
    setPropios(estado.propios);
    setEditando('general');
    setErroresServidor({});
    setConflicto(null);
  }

  useEffect(() => {
    api('/calendario', { token })
      .then((d) => {
        const e = estadoInicial(d.dias);
        setOriginal(e);
        aplicar(e);
      })
      .catch((err) => {
        showToast(err.message, 'error');
        const e = estadoInicial([]);
        setOriginal(e);
        aplicar(e);
      });
  }, [token, showToast]);

  const ordenados = ORDEN.filter((d) => activos.includes(d));
  const configDe = (d) => propios[d] || general;
  const enUso = editando === 'general' ? general : propios[editando];
  const diasGenerales = ordenados.filter((d) => !propios[d]);

  const actual = { activos: [...activos].sort(), general, propios };
  const cambios = original && JSON.stringify(actual) !== JSON.stringify({ ...original, activos: [...original.activos].sort() });
  const totalSemana = ordenados.reduce((n, d) => n + bloquesDe(configDe(d)).length, 0);

  const errores = useMemo(() => {
    const porDia = {};
    if (diasGenerales.length) porDia.general = validar(general);
    Object.entries(propios).forEach(([d, c]) => {
      if (activos.includes(Number(d))) porDia[d] = validar(c);
    });
    return porDia;
  }, [general, propios, activos, diasGenerales.length]);
  const hayErrores = Object.values(errores).some((e) => e.length);

  function limpiarAvisos() {
    setErroresServidor({});
    setConflicto(null);
  }

  function alternarDia(d) {
    limpiarAvisos();
    if (activos.includes(d)) {
      setActivos((a) => a.filter((x) => x !== d));
      if (editando === d) setEditando('general');
    } else {
      setActivos((a) => [...a, d]);
    }
  }

  function cambiarConfig(c) {
    limpiarAvisos();
    if (editando === 'general') setGeneral(c);
    else setPropios((p) => ({ ...p, [editando]: c }));
  }

  function personalizar(d) {
    if (!propios[d]) setPropios((p) => ({ ...p, [d]: { ...general } }));
    setEditando(d);
  }

  function usarGeneral(d) {
    setPropios((p) => {
      const copia = { ...p };
      delete copia[d];
      return copia;
    });
    setEditando('general');
    limpiarAvisos();
  }

  async function guardar() {
    if (!activos.length) {
      showToast('Seleccione al menos un día de atención.', 'error');
      return;
    }
    if (hayErrores) {
      showToast('Revise los datos marcados en rojo.', 'error');
      return;
    }
    setGuardando(true);
    limpiarAvisos();
    const dias = ordenados.map((d) => {
      const c = configDe(d);
      return {
        diaSemana: d,
        horaInicio: c.horaInicio,
        horaFin: c.horaFin,
        duracionMin: Number(c.duracionMin),
        descansoMin: Number(c.descansoMin),
        almuerzoInicio: c.conAlmuerzo ? c.almuerzoInicio : null,
        almuerzoFin: c.conAlmuerzo ? c.almuerzoFin : null,
        modalidad: c.modalidad,
      };
    });
    try {
      await api('/calendario', { method: 'PUT', token, body: { dias } });
      setOriginal(actual);
      showToast('Horario de atención guardado.', 'success');
    } catch (e) {
      if (e.status === 409) setConflicto({ mensaje: e.message, citas: e.detalles.citas || [] });
      else {
        if (e.status === 400) setErroresServidor(e.detalles || {});
        showToast(e.message, 'error');
      }
    } finally {
      setGuardando(false);
    }
  }

  if (!original) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin" /> Cargando horario…
      </div>
    );
  }

  const tituloPrevia =
    editando === 'general'
      ? diasGenerales.length
        ? `Vista previa · ${diasGenerales.length === 1 ? DIAS[diasGenerales[0]] : 'días con horario general'}`
        : 'Vista previa'
      : `Vista previa · ${DIAS[editando]}`;
  const configPrevia = editando === 'general' ? (diasGenerales.length ? general : null) : propios[editando];
  const erroresEnUso = [
    ...((editando === 'general' ? errores.general : errores[editando]) || []),
    ...(editando === 'general' ? diasGenerales.flatMap((d) => erroresServidor[d] || []) : erroresServidor[editando] || []),
  ];

  return (
    <div className="space-y-6">
      {conflicto && (
        <div className="bg-coral-50 border border-coral-200 rounded-xl p-5 flex gap-3">
          <AlertTriangle className="w-5 h-5 text-coral-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-oxford-900">No se guardaron los cambios</h3>
            <p className="text-sm text-slate-600 mt-0.5">{conflicto.mensaje}</p>
            <ul className="mt-3 divide-y divide-coral-100 text-sm">
              {conflicto.citas.map((c) => (
                <li key={c.id} className="py-1.5 flex flex-wrap gap-x-4">
                  <span className="text-oxford-900 font-medium">
                    {fechaLarga(c.fecha)}, {c.hora}
                  </span>
                  <span className="text-slate-600">
                    {c.paciente?.nombres} · {c.paciente?.telefono}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Paso 1 */}
          <section className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-base font-semibold text-oxford-900">1. ¿Qué días atiende?</h2>
            <p className="text-sm text-slate-500 mt-0.5 mb-4">Toque un día para activarlo o desactivarlo.</p>
            <div className="flex flex-wrap gap-2">
              {ORDEN.map((d) => {
                const activo = activos.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => alternarDia(d)}
                    aria-pressed={activo}
                    title={DIAS[d]}
                    className={`w-[74px] py-2.5 rounded-lg border text-sm transition ${
                      activo ? 'bg-oxford-900 border-oxford-900 text-white font-medium' : 'bg-white border-slate-300 text-slate-500 hover:border-slate-400'
                    }`}
                  >
                    <span className="sm:hidden">{INICIALES[d]}</span>
                    <span className="hidden sm:inline">{DIAS[d].slice(0, 3)}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Paso 2 */}
          <section className="bg-white rounded-xl border border-slate-200 p-6">
            {editando === 'general' ? (
              <>
                <h2 className="text-base font-semibold text-oxford-900">2. ¿En qué horario atiende?</h2>
                <p className="text-sm text-slate-500 mt-0.5 mb-5">
                  {diasGenerales.length
                    ? `Se aplica a: ${diasGenerales.map((d) => DIAS[d]).join(', ')}.`
                    : 'Todos sus días tienen un horario propio.'}
                </p>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setEditando('general')}
                  className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-oxford-900 mb-3"
                >
                  <ArrowLeft className="w-4 h-4" /> Volver al horario general
                </button>
                <div className="flex flex-wrap items-start justify-between gap-2 mb-5">
                  <div>
                    <h2 className="text-base font-semibold text-oxford-900">Horario del {nombreDia(editando)}</h2>
                    <p className="text-sm text-slate-500 mt-0.5">Este día tiene un horario distinto al general.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => usarGeneral(editando)}
                    className="text-sm text-clinical-700 hover:underline"
                  >
                    Usar el horario general
                  </button>
                </div>
              </>
            )}
            {(editando !== 'general' || diasGenerales.length > 0) && enUso && (
              <FormularioJornada config={enUso} onCambio={cambiarConfig} errores={erroresEnUso} />
            )}
          </section>

          {/* Paso 3 */}
          {ordenados.length > 1 && (
            <section className="bg-white rounded-[24px] border border-stone-200/90 shadow-sm p-6">
              <h2 className="text-base font-semibold text-oxford-900">3. ¿Algún día es diferente?</h2>
              <p className="text-sm text-slate-500 mt-0.5 mb-4">Opcional. Por ejemplo, si el sábado solo atiende en la mañana.</p>
              <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {ordenados.map((d) => {
                  const c = configDe(d);
                  const propio = Boolean(propios[d]);
                  const conError = (errores[propio ? d : 'general'] || []).length > 0 || (erroresServidor[d] || []).length > 0;
                  return (
                    <li key={d} className={`px-4 py-3 flex items-center gap-4 ${editando === d ? 'bg-slate-50' : ''}`}>
                      <span className="w-24 text-sm font-medium text-oxford-900">{DIAS[d]}</span>
                      <span className={`flex-1 text-sm ${conError ? 'text-coral-600' : 'text-slate-600'}`}>
                        {c.horaInicio} a {c.horaFin} · {bloquesDe(c).length} consultas
                        {propio && <span className="ml-2 text-xs text-clinical-700">Horario propio</span>}
                      </span>
                      <button
                        type="button"
                        onClick={() => (propio ? setEditando(d) : personalizar(d))}
                        className="text-sm text-clinical-700 hover:underline shrink-0"
                      >
                        {propio ? 'Editar' : 'Cambiar'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {erroresServidor.general && <p className="text-sm text-coral-600">{erroresServidor.general.join(' ')}</p>}

          <div className="bg-white rounded-[24px] border border-stone-200/90 shadow-sm px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 lg:sticky lg:bottom-4">
            <p className="text-sm text-slate-600">
              {ordenados.length} {ordenados.length === 1 ? 'día' : 'días'} · {totalSemana} consultas por semana
              {cambios && <span className="block sm:inline sm:ml-2 text-amber-700">Tiene cambios sin guardar</span>}
            </p>
            <div className="flex items-center gap-2">
              {cambios && (
                <button
                  type="button"
                  onClick={() => aplicar(original)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm text-slate-600 hover:bg-slate-100"
                >
                  <RotateCcw className="w-4 h-4" /> Descartar
                </button>
              )}
              <button
                type="button"
                onClick={guardar}
                disabled={guardando || !cambios}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-clinical-600 text-white text-sm font-semibold hover:bg-clinical-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                {guardando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Guardar horario
              </button>
            </div>
          </div>
        </div>

        <aside className="lg:col-span-4 bg-[#FBF8F1] rounded-[24px] border border-stone-200/90 shadow-sm p-6 lg:sticky lg:top-24">
          <VistaPrevia titulo={tituloPrevia} config={configPrevia} />
        </aside>
      </div>
    </div>
  );
}
