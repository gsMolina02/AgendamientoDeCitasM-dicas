import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { AlertCircle, Check, CheckCircle2, HeartPulse, Loader2, Mail, ShieldCheck } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';

const inputBase =
  'w-full px-3 py-2.5 text-sm rounded-xl bg-white border border-slate-300 text-oxford-900 placeholder-slate-400 focus:border-clinical-600 focus:ring-2 focus:ring-clinical-500/20 outline-none transition';

// RF-001: Confirmación del código de 6 dígitos enviado al correo.
export default function Verificar() {
  const [params] = useSearchParams();
  const { state } = useLocation();
  const { showToast } = useToast();
  const [email, setEmail] = useState(params.get('email') || '');
  const [codigo, setCodigo] = useState('');
  const [mensaje, setMensaje] = useState(state?.mensaje || null);
  const [error, setError] = useState(null);
  const [activada, setActivada] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  async function confirmar(e) {
    e.preventDefault();
    setError(null);
    setOcupado(true);
    try {
      const d = await api('/auth/verificar', { method: 'POST', body: { email, codigo } });
      setMensaje(d.mensaje);
      setActivada(true);
      showToast('Cuenta activada correctamente.', 'success');
    } catch (err) {
      setError(err.message);
    } finally {
      setOcupado(false);
    }
  }

  async function reenviar() {
    setError(null);
    setOcupado(true);
    try {
      const d = await api('/auth/reenviar-codigo', { method: 'POST', body: { email } });
      setMensaje(d.mensaje);
      showToast('Nuevo código enviado a su correo.', 'info');
    } catch (err) {
      setError(err.message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="flex-1 bg-slate-50 flex flex-col items-center justify-center p-4 sm:p-6 min-h-screen">
      <div className="max-w-md w-full">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-11 h-11 rounded-xl bg-oxford-900 text-clinical-400 flex items-center justify-center shadow-sm mb-3">
            <HeartPulse className="w-6 h-6" />
          </div>
          <span className="font-extrabold text-base tracking-tight text-oxford-900">MedGeneral</span>
          <span className="text-xs text-slate-500 mt-0.5">Verificación de cuenta</span>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-xl bg-clinical-50 border border-clinical-200 text-clinical-700 flex items-center justify-center shrink-0">
              {activada ? <CheckCircle2 className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
            </div>
            <div>
              <h1 className="text-base font-bold text-oxford-900">
                {activada ? 'Cuenta activada' : 'Verificar correo electrónico'}
              </h1>
              <p className="text-xs text-slate-500">
                {activada
                  ? 'Su correo fue confirmado correctamente.'
                  : 'Ingrese el código de 6 dígitos enviado a su correo.'}
              </p>
            </div>
          </div>

          {activada ? (
            <div className="space-y-4">
              {mensaje && (
                <div className="p-3 rounded-xl bg-clinical-50 border border-clinical-200 text-clinical-800 text-xs">
                  {mensaje}
                </div>
              )}
              <Link
                to="/login"
                className="w-full py-2.5 px-4 rounded-xl bg-clinical-600 hover:bg-clinical-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
              >
                <Check className="w-4 h-4" /> Ir a iniciar sesión
              </Link>
            </div>
          ) : (
            <form onSubmit={confirmar} className="space-y-4">
              {mensaje && (
                <div className="p-3 rounded-xl bg-clinical-50 border border-clinical-200 text-clinical-800 text-xs">
                  {mensaje}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-oxford-900 mb-1.5">Correo electrónico</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="paciente@correo.ec"
                    className={`${inputBase} pl-10`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-oxford-900 mb-1.5">Código de 6 dígitos</label>
                <input
                  type="text"
                  maxLength={6}
                  inputMode="numeric"
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
                  required
                  placeholder="000000"
                  className="w-full py-2.5 tracking-[0.5em] text-center text-lg font-mono font-bold rounded-xl bg-white border border-slate-300 text-oxford-900 focus:border-clinical-600 focus:ring-2 focus:ring-clinical-500/20 outline-none"
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-coral-50 border border-coral-200 text-coral-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={ocupado || codigo.length < 6}
                className="w-full py-2.5 px-4 rounded-xl bg-clinical-600 hover:bg-clinical-700 disabled:opacity-60 text-white font-bold text-sm transition flex items-center justify-center gap-2"
              >
                {ocupado ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                {ocupado ? 'Verificando…' : 'Activar cuenta'}
              </button>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={reenviar}
                  disabled={ocupado || !email}
                  className="text-clinical-700 hover:underline font-semibold disabled:opacity-50"
                >
                  Reenviar código
                </button>
                <Link to="/login" className="text-slate-500 hover:text-oxford-900">
                  Volver al acceso
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
