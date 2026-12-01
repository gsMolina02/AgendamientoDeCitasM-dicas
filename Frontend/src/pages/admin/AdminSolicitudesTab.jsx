import { useState } from 'react';
import { Award, Check, FileCheck, FileText, Inbox, X } from 'lucide-react';
import { solicitudesMedicos } from '../../data/demoAdmin';
import { fecha } from '../../utils/formato';
import { useToast } from '../../context/ToastContext';

const TIPOS_RECHAZO = {
  documento: ['Documento ilegible o con errores', 'El médico podrá reenviar la licencia.'],
  fraude: ['Información falsa o no oficial', 'Rechazo definitivo: se bloquean la cédula y el correo.'],
};

function iniciales(nombre) {
  return nombre
    .replace(/^(Dr\.|Dra\.)\s*/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
}

// RF-006: revisión de solicitudes de registro de médicos.
export default function AdminSolicitudesTab() {
  const { showToast } = useToast();
  const [lista, setLista] = useState(solicitudesMedicos);
  const [seleccionada, setSeleccionada] = useState(null);
  const [rechazando, setRechazando] = useState(false);
  const [tipoRechazo, setTipoRechazo] = useState('documento');
  const [motivo, setMotivo] = useState('');

  function cerrar() {
    setSeleccionada(null);
    setRechazando(false);
    setMotivo('');
    setTipoRechazo('documento');
  }

  function resolver(id, texto, tipo = 'success') {
    setLista((l) => l.filter((s) => s.id !== id));
    showToast(texto, tipo);
    cerrar();
  }

  function rechazar(e) {
    e.preventDefault();
    resolver(
      seleccionada.id,
      tipoRechazo === 'fraude'
        ? `Se rechazó definitivamente la solicitud de ${seleccionada.nombres}.`
        : `Se solicitó a ${seleccionada.nombres} reenviar su documentación.`,
      tipoRechazo === 'fraude' ? 'error' : 'info'
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h3 className="font-bold text-base text-oxford-900 flex items-center gap-2">
            <FileCheck className="w-4 h-4 text-clinical-600" /> Solicitudes de médicos
          </h3>
          <p className="text-xs text-slate-400">
            Verifique los datos y la licencia profesional antes de habilitar la cuenta.
          </p>
        </div>
        <span
          className={`text-xs font-bold px-3 py-1 rounded-full self-start sm:self-auto ${
            lista.length > 0 ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-slate-100 text-slate-600'
          }`}
        >
          {lista.length} pendientes
        </span>
      </div>

      {lista.length === 0 ? (
        <div className="py-12 text-center flex flex-col items-center gap-1.5 text-slate-400">
          <Inbox className="w-8 h-8 mb-1" />
          <strong className="text-sm text-oxford-900">Sin solicitudes pendientes</strong>
          <span className="text-xs">Las nuevas solicitudes de registro aparecerán aquí.</span>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-slate-400 border-b border-slate-200 text-[11px] uppercase tracking-wider">
                <th className="py-2.5 px-3">Médico</th>
                <th className="py-2.5 px-3">Cédula</th>
                <th className="py-2.5 px-3">Consultorio</th>
                <th className="py-2.5 px-3">Modalidad</th>
                <th className="py-2.5 px-3">Recibida</th>
                <th className="py-2.5 px-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {lista.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50 transition">
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-oxford-900 text-clinical-400 flex items-center justify-center font-bold text-xs shrink-0">
                        {iniciales(s.nombres)}
                      </div>
                      <div>
                        <div className="font-semibold text-oxford-900">{s.nombres}</div>
                        <div className="text-[11px] text-slate-400">{s.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px]">{s.cedula}</td>
                  <td className="py-3 px-3">{s.consultorio}</td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-clinical-50 text-clinical-700 border border-clinical-200">
                      {s.modalidad}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-slate-500">{fecha(s.fechaSolicitud)}</td>
                  <td className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSeleccionada(s)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-clinical-50 text-oxford-900 hover:text-clinical-700 border border-slate-200 font-bold text-xs transition"
                    >
                      Revisar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {seleccionada && (
        <div className="fixed inset-0 z-50 bg-oxford-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white max-w-lg w-full max-h-[90vh] overflow-y-auto rounded-3xl shadow-2xl border border-slate-200">
            <div className="bg-oxford-900 text-white p-5 flex items-start justify-between gap-3">
              <div>
                <h4 className="font-bold text-sm">{seleccionada.nombres}</h4>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Solicitud recibida el {fecha(seleccionada.fechaSolicitud)}
                </p>
              </div>
              <button type="button" onClick={cerrar} className="text-slate-400 hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div>
                  <dt className="text-[10px] uppercase font-bold text-slate-400">Cédula</dt>
                  <dd className="font-mono font-bold text-oxford-900 mt-0.5">{seleccionada.cedula}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase font-bold text-slate-400">Correo</dt>
                  <dd className="text-oxford-900 font-medium mt-0.5">{seleccionada.email}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase font-bold text-slate-400">Teléfono</dt>
                  <dd className="text-oxford-900 font-medium mt-0.5">{seleccionada.telefono}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase font-bold text-slate-400">Modalidad</dt>
                  <dd className="text-clinical-700 font-bold mt-0.5">{seleccionada.modalidad}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase font-bold text-slate-400">Consultorio</dt>
                  <dd className="text-oxford-900 font-medium mt-0.5">{seleccionada.consultorio}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase font-bold text-slate-400">Dirección</dt>
                  <dd className="text-oxford-900 font-medium mt-0.5">{seleccionada.direccion}</dd>
                </div>
              </dl>

              <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-oxford-900 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-coral-500" /> {seleccionada.licencia}
                  </span>
                  <span className="text-[10px] text-slate-400">Licencia profesional</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-center space-y-1">
                  <Award className="w-6 h-6 text-clinical-600 mx-auto" />
                  <div className="text-[11px] font-bold text-oxford-900">MINISTERIO DE SALUD PÚBLICA</div>
                  <div className="text-[10px] text-slate-500">Documento adjunto para validación</div>
                </div>
              </div>

              {!rechazando ? (
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setRechazando(true)}
                    className="px-4 py-2 rounded-xl bg-coral-50 hover:bg-coral-100 text-coral-600 border border-coral-200 font-bold text-xs transition"
                  >
                    Rechazar
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      resolver(
                        seleccionada.id,
                        `La cuenta de ${seleccionada.nombres} fue aprobada y se le notificó por correo.`
                      )
                    }
                    className="px-4 py-2 rounded-xl bg-clinical-600 hover:bg-clinical-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition"
                  >
                    <Check className="w-4 h-4" /> Aprobar cuenta
                  </button>
                </div>
              ) : (
                <form onSubmit={rechazar} className="space-y-3 pt-3 border-t border-slate-200">
                  <fieldset className="space-y-2">
                    <legend className="text-xs font-bold text-oxford-900 mb-1.5">Motivo del rechazo</legend>
                    {Object.entries(TIPOS_RECHAZO).map(([valor, [titulo, desc]]) => (
                      <label
                        key={valor}
                        className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${
                          tipoRechazo === valor ? 'border-clinical-600 bg-clinical-50' : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="radio"
                          name="tipo"
                          checked={tipoRechazo === valor}
                          onChange={() => setTipoRechazo(valor)}
                          className="mt-0.5 accent-clinical-600"
                        />
                        <div>
                          <div className="font-bold text-oxford-900">{titulo}</div>
                          <div className="text-[11px] text-slate-500">{desc}</div>
                        </div>
                      </label>
                    ))}
                  </fieldset>

                  <div>
                    <label className="block text-xs font-bold text-oxford-900 mb-1">Observación para el médico</label>
                    <textarea
                      value={motivo}
                      onChange={(e) => setMotivo(e.target.value)}
                      rows={3}
                      required
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:border-clinical-600 outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setRechazando(false)}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition"
                    >
                      Volver
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-coral-600 hover:bg-coral-500 text-white font-bold text-xs transition"
                    >
                      Confirmar rechazo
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
