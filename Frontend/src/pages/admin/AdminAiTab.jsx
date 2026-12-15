import { useState } from 'react';
import { Bot, Check, Clock, Save } from 'lucide-react';
import { configAgente } from '../../data/demoAdmin';
import { useToast } from '../../context/ToastContext';

const PARAMETROS = [
  ['horasMinimasAntelacion', 1, 168, 'Antelación mínima', 'horas', 'Tiempo mínimo antes de la cita para permitir el cambio.'],
  ['opcionesPropuestas', 2, 3, 'Horarios propuestos', 'opciones', 'Cantidad de alternativas que ofrece el asistente.'],
  ['diasBusqueda', 1, 60, 'Ventana de búsqueda', 'días', 'Días hacia adelante en los que se busca disponibilidad.'],
];

// RF-012: configuración de parámetros del agente conversacional.
export default function AdminAiTab() {
  const { showToast } = useToast();
  const [form, setForm] = useState(configAgente);
  const [errores, setErrores] = useState({});
  const [guardado, setGuardado] = useState(false);

  function cambiar(e) {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    setGuardado(false);
  }

  function guardar(e) {
    e.preventDefault();
    const nuevos = {};
    for (const [campo, min, max] of PARAMETROS) {
      const n = Number(form[campo]);
      if (!Number.isInteger(n) || n < min || n > max) {
        nuevos[campo] = `Ingrese un valor entre ${min} y ${max}.`;
      }
    }
    setErrores(nuevos);
    if (Object.keys(nuevos).length === 0) {
      setGuardado(true);
      showToast('Cambios guardados.', 'success');
    }
  }

  const horarios = ['14:00', '15:30', '17:00'].slice(0, Number(form.opcionesPropuestas) === 2 ? 2 : 3);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form onSubmit={guardar} noValidate className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="border-b border-slate-100 pb-3">
          <h3 className="font-bold text-base text-oxford-900">Asistente virtual</h3>
          <p className="text-xs text-slate-400">Reglas que aplica el asistente al re-agendar citas de los pacientes.</p>
        </div>

        <div className="flex items-center justify-between gap-4 py-3 border-b border-slate-100">
          <div>
            <div className="text-xs font-bold text-oxford-900">Asistente habilitado</div>
            <div className="text-[11px] text-slate-500">Los pacientes podrán re-agendar sus citas mediante el chat.</div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" name="activo" checked={form.activo} onChange={cambiar} className="sr-only peer" />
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
            value={form.mensajeBienvenida}
            onChange={cambiar}
            className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-300 focus:border-clinical-600 outline-none text-oxford-900"
          />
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
            className="px-4 py-2.5 rounded-xl bg-clinical-600 hover:bg-clinical-700 text-white font-bold text-xs shadow-sm transition flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" /> Guardar cambios
          </button>
        </div>
      </form>

      <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="font-bold text-sm text-oxford-900">Vista previa</h3>
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
              form.activo ? 'bg-clinical-100 text-clinical-800' : 'bg-slate-100 text-slate-500'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${form.activo ? 'bg-clinical-500' : 'bg-slate-400'}`} />
            {form.activo ? 'En línea' : 'Desactivado'}
          </span>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3 text-xs">
          <div className="flex items-start gap-2">
            <div className="w-7 h-7 rounded-lg bg-clinical-600 text-white flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <p className="bg-white border border-slate-200 rounded-2xl rounded-tl-none p-3 text-slate-700 shadow-sm">
              {form.mensajeBienvenida}
            </p>
          </div>

          <div className="flex justify-end">
            <p className="bg-oxford-900 text-white rounded-2xl rounded-tr-none p-3 max-w-[85%] shadow-sm">
              Quisiera mover mi cita del jueves para el viernes en la tarde.
            </p>
          </div>

          <div className="flex items-start gap-2">
            <div className="w-7 h-7 rounded-lg bg-clinical-600 text-white flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <p className="bg-white border border-slate-200 rounded-2xl rounded-tl-none p-3 text-slate-700 shadow-sm">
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
