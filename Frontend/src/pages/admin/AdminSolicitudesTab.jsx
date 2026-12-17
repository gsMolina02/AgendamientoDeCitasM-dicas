import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  ExternalLink,
  Eye,
  FileCheck,
  FileText,
  Inbox,
  Loader2,
  X,
} from 'lucide-react';
import { api, apiBlob } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fecha } from '../../utils/formato';
import { MapaConsultorio } from '../../components/MapaConsultorio';

const FILTROS = [
  { id: 'pendiente', label: 'Pendientes' },
  { id: 'aprobada', label: 'Aprobadas' },
  { id: 'rechazada', label: 'Rechazadas' },
];

const TIPOS_RECHAZO = {
  documento: [
    'Solicitar subsanación (documento ilegible o con errores)',
    'Se notifica al médico para que reenvíe su licencia PDF corregida.',
  ],
  fraude: [
    'Rechazo definitivo (información falsa o no oficial)',
    'Bloqueo permanente: no podrá volver a registrarse con esta cédula ni correo.',
  ],
};

const MODALIDADES = {
  presencial: 'Presencial',
  virtual: 'Virtual',
  mixta: 'Presencial y virtual',
};

function iniciales(nombre) {
  return String(nombre || 'M')
    .replace(/^(Dr\.|Dra\.)\s*/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
}

// RF-006: revisión de solicitudes de registro de médicos (aprobar, subsanar o rechazar).
export default function AdminSolicitudesTab({ onCambioPendientes }) {
  const { token } = useAuth();
  const { showToast } = useToast();

  const [filtro, setFiltro] = useState('pendiente');
  const [lista, setLista] = useState(null);
  const [conteo, setConteo] = useState({ pendiente: 0, aprobada: 0, rechazada: 0 });
  const [seleccionada, setSeleccionada] = useState(null);

  // Estado del visor PDF y decisión
  const [pdfUrl, setPdfUrl] = useState(null);
  const [cargandoPdf, setCargandoPdf] = useState(false);
  const [errorPdf, setErrorPdf] = useState(null);
  const [licenciaVista, setLicenciaVista] = useState(false);

  const [rechazando, setRechazando] = useState(false);
  const [tipoRechazo, setTipoRechazo] = useState('documento');
  const [motivo, setMotivo] = useState('');
  const [errorForm, setErrorForm] = useState(null);
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(
    async (estado = filtro) => {
      setLista(null);
      try {
        const d = await api(`/admin/medicos?estado=${estado}`, { token });
        setLista(d.solicitudes || []);
        const nextConteo = d.conteo || { pendiente: 0, aprobada: 0, rechazada: 0 };
        setConteo(nextConteo);
        onCambioPendientes?.(nextConteo.pendiente || 0);
      } catch (err) {
        setLista([]);
        showToast(err.message, 'error');
      }
    },
    [filtro, token, showToast, onCambioPendientes]
  );

  useEffect(() => {
    cargar(filtro);
  }, [cargar, filtro]);

  useEffect(
    () => () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    },
    [pdfUrl]
  );

  function cerrar() {
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    setPdfUrl(null);
    setErrorPdf(null);
    setLicenciaVista(false);
    setSeleccionada(null);
    setRechazando(false);
    setMotivo('');
    setTipoRechazo('documento');
    setErrorForm(null);
  }

  function abrirRevision(solicitud) {
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    setPdfUrl(null);
    setErrorPdf(null);
    setLicenciaVista(!solicitud.tieneLicencia);
    setRechazando(false);
    setMotivo('');
    setTipoRechazo('documento');
    setErrorForm(null);
    setSeleccionada(solicitud);
  }

  async function verLicenciaPdf() {
    if (!seleccionada) return;
    setCargandoPdf(true);
    setErrorPdf(null);
    try {
      const blob = await apiBlob(`/admin/medicos/${seleccionada.id}/licencia`, { token });
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
      const url = URL.createObjectURL(blob);
      setPdfUrl(url);
      setLicenciaVista(true);
    } catch (err) {
      setErrorPdf(err.message);
    } finally {
      setCargandoPdf(false);
    }
  }

  async function enviarDecision(decision, observacion) {
    if (!seleccionada) return;
    setErrorForm(null);
    setEnviando(true);
    try {
      const d = await api(`/admin/medicos/${seleccionada.id}`, {
        method: 'PATCH',
        token,
        body: { decision, observacion: observacion?.trim() || undefined },
      });
      showToast(d.mensaje, decision === 'rechazar' ? 'error' : decision === 'subsanar' ? 'info' : 'success');
      cerrar();
      cargar(filtro);
    } catch (err) {
      setErrorForm(err.detalles?.observacion || err.detalles?.decision || err.message);
    } finally {
      setEnviando(false);
    }
  }

  function confirmarRechazo(e) {
    e.preventDefault();
    const decision = tipoRechazo === 'fraude' ? 'rechazar' : 'subsanar';
    enviarDecision(decision, motivo);
  }

  const esPendiente = seleccionada?.estadoSolicitud === 'pendiente';
  const puedeAprobar = !seleccionada?.tieneLicencia || licenciaVista;

  return (
    <div className="bg-white rounded-[26px] border border-stone-200/90 p-6 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-100">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#0B2B26] flex items-center gap-2">
            <FileCheck className="w-4 h-4 text-clinical-600" /> Solicitudes de médicos
          </h3>
          <p className="text-xs text-stone-500">
            Verifique los datos y visualice la licencia profesional en PDF antes de habilitar una cuenta.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-2xl bg-stone-200/60 border border-stone-200/80 self-start sm:self-auto">
          {FILTROS.map((f) => {
            const activo = filtro === f.id;
            const n = conteo[f.id] || 0;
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
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    activo
                      ? 'bg-clinical-400 text-[#0B2B26]'
                      : f.id === 'pendiente' && n > 0
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-stone-200 text-stone-600'
                  }`}
                >
                  {n}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {lista === null ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin" /> Cargando solicitudes…
        </div>
      ) : lista.length === 0 ? (
        <div className="py-12 text-center flex flex-col items-center gap-1.5 text-slate-400">
          <Inbox className="w-8 h-8 mb-1" />
          <strong className="text-sm text-oxford-900">
            {filtro === 'pendiente'
              ? 'Sin solicitudes pendientes'
              : filtro === 'aprobada'
                ? 'Sin médicos aprobados'
                : 'Sin solicitudes rechazadas'}
          </strong>
          <span className="text-xs">Las solicitudes en este estado aparecerán aquí automáticamente.</span>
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
                        <div className="font-semibold text-oxford-900 flex items-center gap-1.5 flex-wrap">
                          <span>{s.nombres}</span>
                          {s.subsanacionSolicitada && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              Subsanación solicitada
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">{s.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px]">{s.cedula}</td>
                  <td className="py-3 px-3">{s.consultorio}</td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-clinical-50 text-clinical-700 border border-clinical-200">
                      {MODALIDADES[s.modalidad] || s.modalidad}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-slate-500">{s.fechaSolicitud ? fecha(s.fechaSolicitud) : '—'}</td>
                  <td className="py-3 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => abrirRevision(s)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-clinical-50 text-oxford-900 hover:text-clinical-700 border border-slate-200 font-bold text-xs transition"
                    >
                      {s.estadoSolicitud === 'pendiente' ? 'Revisar' : 'Ver detalle'}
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
          <div className="bg-white max-w-2xl w-full max-h-[90vh] overflow-y-auto rounded-3xl shadow-2xl border border-slate-200">
            <div className="bg-oxford-900 text-white p-5 flex items-start justify-between gap-3">
              <div>
                <h4 className="font-bold text-sm">{seleccionada.nombres}</h4>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Solicitud recibida el {seleccionada.fechaSolicitud ? fecha(seleccionada.fechaSolicitud) : '—'}
                </p>
              </div>
              <button type="button" onClick={cerrar} className="text-slate-400 hover:text-white p-1" aria-label="Cerrar">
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
                  <dd className="text-clinical-700 font-bold mt-0.5">
                    {MODALIDADES[seleccionada.modalidad] || seleccionada.modalidad}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase font-bold text-slate-400">Consultorio</dt>
                  <dd className="text-oxford-900 font-medium mt-0.5">{seleccionada.consultorio}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase font-bold text-slate-400">Dirección consultorio</dt>
                  <dd className="text-oxford-900 font-medium mt-0.5">{seleccionada.direccionConsultorio}</dd>
                </div>
              </dl>

              {seleccionada.direccionConsultorio && (
                <MapaConsultorio direccion={seleccionada.direccionConsultorio} compacto />
              )}

              {seleccionada.observacionRevision && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-0.5">
                  <div className="text-[11px] font-bold">
                    {seleccionada.subsanacionSolicitada ? 'Subsanación solicitada previamente:' : 'Observación de revisión:'}
                  </div>
                  <p className="text-xs">{seleccionada.observacionRevision}</p>
                </div>
              )}

              {/* Licencia PDF */}
              <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-oxford-900 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-coral-500" />
                    {seleccionada.licencia || 'Sin archivo PDF adjunto'}
                  </span>
                  {seleccionada.tieneLicencia && (
                    <div className="flex items-center gap-2">
                      {pdfUrl && (
                        <a
                          href={pdfUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-oxford-900 font-semibold text-[11px]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Nueva pestaña
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={verLicenciaPdf}
                        disabled={cargandoPdf}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-oxford-900 hover:bg-oxford-800 text-white font-bold text-[11px] disabled:opacity-60 transition"
                      >
                        {cargandoPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
                        {pdfUrl ? 'Recargar PDF' : 'Visualizar licencia PDF'}
                      </button>
                    </div>
                  )}
                </div>

                {errorPdf && (
                  <div className="p-3 rounded-xl bg-coral-50 border border-coral-200 text-coral-700 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorPdf}</span>
                  </div>
                )}

                {pdfUrl ? (
                  <iframe
                    src={pdfUrl}
                    title={`Licencia profesional de ${seleccionada.nombres}`}
                    className="w-full h-72 rounded-xl border border-slate-200 bg-slate-50"
                  />
                ) : (
                  <div className="p-4 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-center space-y-1">
                    <div className="text-[11px] font-bold text-oxford-900">
                      {seleccionada.tieneLicencia
                        ? 'Documento PDF disponible para verificación'
                        : 'Cuenta registrada sin archivo PDF adjunto'}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {seleccionada.tieneLicencia
                        ? 'Haga clic en "Visualizar licencia PDF" para revisar el documento antes de aprobar.'
                        : 'Médico sembrado o sin licencia digital cargada.'}
                    </div>
                  </div>
                )}
              </div>

              {errorForm && (
                <div className="p-3 rounded-xl bg-coral-50 border border-coral-200 text-coral-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorForm}</span>
                </div>
              )}

              {esPendiente ? (
                !rechazando ? (
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    {!puedeAprobar && (
                      <p className="text-[11px] text-amber-700 text-right">
                        Debe visualizar el documento PDF de la licencia antes de habilitar la aprobación.
                      </p>
                    )}
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={enviando}
                        onClick={() => {
                          setErrorForm(null);
                          setRechazando(true);
                        }}
                        className="px-4 py-2 rounded-xl bg-coral-50 hover:bg-coral-100 text-coral-600 border border-coral-200 font-bold text-xs transition"
                      >
                        Observar / Rechazar
                      </button>
                      <button
                        type="button"
                        disabled={enviando || !puedeAprobar}
                        onClick={() => enviarDecision('aprobar')}
                        className="px-4 py-2 rounded-xl bg-clinical-600 hover:bg-clinical-700 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition"
                      >
                        {enviando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                        Aprobar cuenta
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={confirmarRechazo} className="space-y-3 pt-3 border-t border-slate-200">
                    <fieldset className="space-y-2">
                      <legend className="text-xs font-bold text-oxford-900 mb-1.5">Tipo de resolución</legend>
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
                      <label className="block text-xs font-bold text-oxford-900 mb-1">
                        Observación para el médico (mín. 5 caracteres)
                      </label>
                      <textarea
                        value={motivo}
                        onChange={(e) => setMotivo(e.target.value)}
                        rows={3}
                        minLength={5}
                        maxLength={255}
                        required
                        placeholder={
                          tipoRechazo === 'fraude'
                            ? 'Ej.: Número de registro profesional inconsistente con el MSP…'
                            : 'Ej.: El PDF adjunto está borroso; por favor vuelva a cargar una copia legible…'
                        }
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:border-clinical-600 outline-none"
                      />
                      <div className="text-[10px] text-slate-400 text-right mt-0.5">{motivo.length}/255</div>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={enviando}
                        onClick={() => setRechazando(false)}
                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition"
                      >
                        Volver
                      </button>
                      <button
                        type="submit"
                        disabled={enviando || motivo.trim().length < 5}
                        className={`px-4 py-2 rounded-xl text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-60 transition ${
                          tipoRechazo === 'fraude' ? 'bg-coral-600 hover:bg-coral-500' : 'bg-amber-600 hover:bg-amber-700'
                        }`}
                      >
                        {enviando && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        {tipoRechazo === 'fraude' ? 'Confirmar rechazo definitivo' : 'Solicitar subsanación'}
                      </button>
                    </div>
                  </form>
                )
              ) : (
                <div className="flex justify-end pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={cerrar}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition"
                  >
                    Cerrar
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
