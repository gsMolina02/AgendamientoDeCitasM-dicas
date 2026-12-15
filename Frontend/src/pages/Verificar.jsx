import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { AlertCircle, Check, CheckCircle2, Mail, ShieldCheck } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';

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
    <section className="flex-1 hero-medical-bg flex items-center justify-center p-4 sm:p-6 min-h-screen relative overflow-hidden">
      <div className="max-w-md w-full relative z-10">
        <div className="hologram-glass-card rounded-[28px] p-6 sm:p-8 text-white">
          <div className="w-12 h-12 rounded-2xl bg-clinical-500/20 text-clinical-400 border border-clinical-400/40 flex items-center justify-center mx-auto mb-4">
            {activada ? <CheckCircle2 className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
          </div>

          <div className="text-center mb-5">
            <h1 className="text-xl font-black text-white">
              {activada ? 'Cuenta activada' : 'Verificación de Correo'}
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              {activada
                ? 'Su correo fue confirmado correctamente.'
                : 'Ingrese el código de 6 dígitos enviado a su correo electrónico.'}
            </p>
          </div>

          {activada ? (
            <div className="space-y-4 text-center">
              {mensaje && (
                <div className="p-3 rounded-xl bg-clinical-500/15 border border-clinical-400/40 text-clinical-200 text-xs">
                  {mensaje}
                </div>
              )}
              <Link
                to="/login"
                className="w-full py-2.5 px-4 rounded-xl bg-clinical-600 hover:bg-clinical-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition"
              >
                <Check className="w-4 h-4" /> Ir a iniciar sesión
              </Link>
            </div>
          ) : (
            <form onSubmit={confirmar} className="space-y-4">
              {mensaje && (
                <div className="p-3 rounded-xl bg-clinical-500/15 border border-clinical-400/40 text-clinical-200 text-xs">
                  {mensaje}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Correo Electrónico</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-clinical-400">
                    <Mail className="w-4 h-4" />
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="paciente@correo.ec"
                    className="w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl bg-oxford-900/60 border border-slate-600/80 text-white placeholder-slate-400 focus:border-clinical-400 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Código de 6 dígitos</label>
                <input
                  type="text"
                  maxLength={6}
                  inputMode="numeric"
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
                  required
                  placeholder="000000"
                  className="w-full py-2.5 tracking-[0.5em] text-center text-lg font-mono font-bold rounded-xl bg-oxford-900 border border-clinical-400/70 text-white focus:outline-none focus:ring-1 focus:ring-clinical-400"
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-coral-500/15 border border-coral-500/40 text-coral-100 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-coral-400 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={ocupado || codigo.length < 6}
                className="w-full py-2.5 px-4 rounded-xl bg-clinical-600 hover:bg-clinical-500 disabled:opacity-50 text-white font-bold text-xs transition flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" /> {ocupado ? 'Verificando…' : 'Activar cuenta'}
              </button>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-700/60">
                <button
                  type="button"
                  onClick={reenviar}
                  disabled={ocupado || !email}
                  className="text-clinical-400 hover:text-clinical-300 font-medium disabled:opacity-50"
                >
                  Reenviar código
                </button>
                <Link to="/login" className="text-slate-300 hover:text-white">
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
