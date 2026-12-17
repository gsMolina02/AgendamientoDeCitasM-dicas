import { useEffect, useState } from 'react';
import { Bot, Check, Clock, Loader2, Save } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const PARAMETROS = [
  ['horasMinimasAntelacion', 1, 168, 'Antelación mínima', 'horas', 'Tiempo mínimo antes de la cita para permitir el cambio.'],
  ['opcionesPropuestas', 2, 3, 'Horarios propuestos', 'opciones', 'Cantidad de alternativas que ofrece el asistente.'],
  ['diasBusqueda', 1, 60, 'Ventana de búsqueda', 'días', 'Días hacia adelante en los que se busca disponibilidad.'],
];

// RF-012: configuración de parámetros del agente conversacional.
export default function AdminAiTab() {
  const { token } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState(null);
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);

  useEffect(() => {
    api('/admin/agente', { token })
      .then((d) => setForm(d))
      .catch((e) => {
        showToast(e.message, 'error');
        setForm({
          activo: true,
          horasMinimasAntelacion: 24,
          opcionesPropuestas: 3,
          diasBusqueda: 14,
          mensajeBienvenida: '',
          retroalimentacion: '',
        });
      });
  }, [token, showToast]);

  if (!form) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 flex items-center justify-center gap-2 text-xs text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin" /> Cargando parámetros del asistente…
      </div>
    );
  }

  function cambiar(e) {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    setErrores((prev) => ({ ...prev, [name]: undefined }));
    setGuardado(false);
  }

  async function guardar(e) {
    e.preventDefault();
    const nuevos = {};
    for (const [campo, min, max] of PARAMETROS) {
      const n = Number(form[campo]);
      if (!Number.isInteger(n) || n < min || n > max) {
        nuevos[campo] = `Ingrese un valor entero entre ${min} y ${max}.`;
      }
    }
    if (String(form.mensajeBienvenida || '').trim().length < 5) {
      nuevos.mensajeBienvenida = 'Ingrese un mensaje de bienvenida (mínimo 5 caracteres).';
    }
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;

    setGuardando(true);
    try {
      const d = await api('/admin/agente', {
        method: 'PUT',
        token,
        body: {
          activo: Boolean(form.activo),
          horasMinimasAntelacion: Number(form.horasMinimasAntelacion),
          opcionesPropuestas: Number(form.opcionesPropuestas),
          diasBusqueda: Number(form.diasBusqueda),
          mensajeBienvenida: form.mensajeBienvenida.trim(),
          retroalimentacion: form.retroalimentacion?.trim() || null,
        },
      });
      setForm(d.config);
      setGuardado(true);
      showToast('Parámetros del asistente actualizados.', 'success');
    } catch (err) {
      if (err.status === 400 && Object.keys(err.detalles || {}).length) {
        setErrores(err.detalles);
      } else {
        showToast(err.message, 'error');
      }
    } finally {
      setGuardando(false);
    }
  }

  const horarios = ['14:00', '15:30', '17:00'].slice(0, Number(form.opcionesPropuestas) === 2 ? 2 : 3);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form onSubmit={guardar} noValidate className="lg:col-span-7 bg-white rounded-[26px] border border-stone-200/90 p-6 shadow-sm space-y-5">
        <div className="border-b border-stone-100 pb-3">
          <h3 className="font-display text-lg font-semibold text-[#0B2B26]">Asistente virtual</h3>
          <p className="text-xs text-stone-500">Reglas que aplica el asistente al re-agendar citas de los pacientes.</p>
        </div>

        <div className="flex items-center justify-between gap-4 py-3 border-b border-slate-100">
          <div>
            <div className="text-xs font-bold text-oxford-900">Asistente habilitado</div>
            <div className="text-[11px] text-slate-500">Los pacientes podrán re-agendar sus citas mediante el chat.</div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" name="activo" checked={Boolean(form.activo)} onChange={cambiar} className="sr-only peer" />
            <div className="w-11 h-6 bg-slate-200 rounded-full peer peer-checked:bg-clinical-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full" />
          </label>
        </div>

        <div className="divide-y divide-slate-100">
          {PARAMETROS.map(([campo, min, max, etiqueta, unidad, ayuda]) => (
            <div key={campo} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-oxford-900">{etiqueta}</div>
                <div className="text-[11px] text-slate-500">{ayuda}</div>
                {errores[campo] && <span className="text-[11px] text-coral-600 font-semibold mt-0.5 block">{errores[campo]}</span>}
              </div>
              <div className="flex items-center shrink-0">
                <input
                  type="number"
                  name={campo}
                  min={min}
                  max={max}
                  value={form[campo]}
                  onChange={cambiar}
                  aria-label={etiqueta}
                  className={`w-20 px-2.5 py-2 text-xs font-bold text-right rounded-l-xl border outline-none ${
                    errores[campo] ? 'border-coral-500 text-coral-600' : 'border-slate-300 text-oxford-900 focus:border-clinical-600'
                  }`}
                />
                <span className="px-3 py-2 text-xs text-slate-500 bg-slate-50 border border-l-0 border-slate-300 rounded-r-xl min-w-[74px] text-center">
                  {unidad}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div>
          <label className="block text-xs font-bold text-oxford-900 mb-1.5">Mensaje de bienvenida</label>
          <textarea
            name="mensajeBienvenida"
            rows={3}
            maxLength={500}
            value={form.mensajeBienvenida}
            onChange={cambiar}
            className={`w-full px-3 py-2.5 text-xs rounded-xl border outline-none text-oxford-900 ${
              errores.mensajeBienvenida ? 'border-coral-500' : 'border-slate-300 focus:border-clinical-600'
            }`}
          />
          {errores.mensajeBienvenida && (
            <span className="text-[11px] text-coral-600 font-semibold mt-0.5 block">{errores.mensajeBienvenida}</span>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          {guardado ? (
            <span className="text-xs font-bold text-clinical-700 flex items-center gap-1.5">
              <Check className="w-4 h-4" /> Cambios guardados
            </span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={guardando}
            className="px-4 py-2.5 rounded-xl bg-clinical-600 hover:bg-clinical-700 disabled:opacity-60 text-white font-bold text-xs shadow-sm transition flex items-center gap-1.5"
          >
            {guardando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Guardar cambios
          </button>
        </div>
      </form>

      <section className="lg:col-span-5 bg-[#FBF8F1] rounded-[26px] border border-stone-200/90 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-stone-200/80">
          <h3 className="font-display text-base font-semibold text-[#0B2B26]">Vista previa</h3>
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
              form.activo ? 'bg-clinical-100 text-clinical-800' : 'bg-slate-100 text-slate-500'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${form.activo ? 'bg-clinical-500' : 'bg-slate-400'}`} />
            {form.activo ? 'En línea' : 'Desactivado'}
          </span>
        </div>

        <div className="bg-white/90 border border-stone-200/90 rounded-2xl p-4 space-y-3 text-xs">
          <div className="flex items-start gap-2">
            <div className="w-7 h-7 rounded-xl bg-[#0B2B26] text-clinical-300 flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <p className="bg-[#F4F1EA] border border-stone-200/80 rounded-2xl rounded-tl-none p-3 text-[#0B2B26] shadow-sm">
              {form.mensajeBienvenida}
            </p>
          </div>

          <div className="flex justify-end">
            <p className="bg-[#0B2B26] text-white rounded-2xl rounded-tr-none p-3 max-w-[85%] shadow-sm">
              Quisiera mover mi cita del jueves para el viernes en la tarde.
            </p>
          </div>

          <div className="flex items-start gap-2">
            <div className="w-7 h-7 rounded-xl bg-[#0B2B26] text-clinical-300 flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <p className="bg-[#F4F1EA] border border-stone-200/80 rounded-2xl rounded-tl-none p-3 text-[#0B2B26] shadow-sm">
              {form.activo
                ? `Con gusto. Estos son los horarios disponibles el viernes: ${horarios.join(', ')}. ¿Cuál prefiere?`
                : 'El asistente no está disponible. Puede re-agendar desde la sección «Mis citas».'}
            </p>
          </div>
        </div>

        <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-clinical-600 shrink-0" />
          Se rechazarán cambios solicitados con menos de <strong>{form.horasMinimasAntelacion} h</strong> de antelación.
        </p>
      </section>
    </div>
  );
}
