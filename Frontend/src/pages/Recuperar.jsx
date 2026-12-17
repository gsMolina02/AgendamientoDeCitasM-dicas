import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  HeartPulse,
  KeyRound,
  Loader2,
  Mail,
} from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';

const inputBase =
  'w-full px-3 py-2.5 text-sm rounded-xl bg-white border border-slate-300 text-oxford-900 placeholder-slate-400 focus:border-clinical-600 focus:ring-2 focus:ring-clinical-500/20 outline-none transition';

// RF-014: recuperación de contraseña mediante código temporal de 6 dígitos por correo.
export default function Recuperar() {
  const [params] = useSearchParams();
  const { showToast } = useToast();

  const [paso, setPaso] = useState('solicitar'); // solicitar | restablecer | listo
  const [email, setEmail] = useState(params.get('email') || '');
  const [codigo, setCodigo] = useState('');
  const [password, setPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');
  const [mensaje, setMensaje] = useState(null);
  const [error, setError] = useState(null);
  const [errores, setErrores] = useState({});
  const [ocupado, setOcupado] = useState(false);

  async function solicitarCodigo(e) {
    if (e) e.preventDefault();
    setError(null);
    setErrores({});
    setOcupado(true);
    try {
      const d = await api('/auth/recuperar', { method: 'POST', body: { email: email.trim() } });
      setMensaje(d.mensaje);
      setPaso('restablecer');
      showToast('Código enviado si la cuenta existe.', 'info');
    } catch (err) {
      setError(err.message);
      setErrores(err.detalles || {});
    } finally {
      setOcupado(false);
    }
  }

  async function restablecer(e) {
    e.preventDefault();
    setError(null);
    setErrores({});
    if (password !== confirmarPassword) {
      setErrores({ confirmarPassword: 'Las contraseñas no coinciden' });
      return;
    }
    setOcupado(true);
    try {
      const d = await api('/auth/restablecer', {
        method: 'POST',
        body: { email: email.trim(), codigo: codigo.trim(), password, confirmarPassword },
      });
      setMensaje(d.mensaje);
      setPaso('listo');
      showToast('Contraseña actualizada correctamente.', 'success');
    } catch (err) {
      setError(err.message);
      setErrores(err.detalles || {});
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
          <span className="text-xs text-slate-500 mt-0.5">Recuperación de contraseña</span>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-xl bg-clinical-50 border border-clinical-200 text-clinical-700 flex items-center justify-center shrink-0">
              {paso === 'listo' ? <CheckCircle2 className="w-5 h-5" /> : <KeyRound className="w-5 h-5" />}
            </div>
            <div>
              <h1 className="text-base font-bold text-oxford-900">
                {paso === 'listo' ? 'Contraseña actualizada' : '¿Olvidaste tu contraseña?'}
              </h1>
              <p className="text-xs text-slate-500">
                {paso === 'solicitar' && 'Ingrese su correo y le enviaremos un código de 6 dígitos.'}
                {paso === 'restablecer' && 'Ingrese el código recibido y defina su nueva contraseña.'}
                {paso === 'listo' && 'Ya puede acceder a la plataforma con su nueva clave.'}
              </p>
            </div>
          </div>

          {paso === 'listo' && (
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
          )}

          {paso === 'solicitar' && (
            <form onSubmit={solicitarCodigo} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-oxford-900 mb-1.5">Correo electrónico</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nombre@correo.com"
                    className={`${inputBase} pl-10`}
                  />
                </div>
                {errores.email && <span className="text-[11px] text-coral-600 mt-0.5 block">{errores.email}</span>}
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-coral-50 border border-coral-200 text-coral-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={ocupado}
                className="w-full py-2.5 px-4 rounded-xl bg-clinical-600 hover:bg-clinical-700 disabled:opacity-60 text-white font-bold text-sm transition flex items-center justify-center gap-2"
              >
                {ocupado && <Loader2 className="w-4 h-4 animate-spin" />}
                Enviar código de recuperación
              </button>

              <div className="pt-2 border-t border-slate-100 text-center">
                <Link to="/login" className="text-xs font-semibold text-slate-500 hover:text-oxford-900 inline-flex items-center gap-1">
                  <ArrowLeft className="w-3.5 h-3.5" /> Volver a iniciar sesión
                </Link>
              </div>
            </form>
          )}

          {paso === 'restablecer' && (
            <form onSubmit={restablecer} className="space-y-3.5">
              {mensaje && (
                <div className="p-3 rounded-xl bg-clinical-50 border border-clinical-200 text-clinical-800 text-xs">
                  {mensaje}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-oxford-900 mb-1">Código de 6 dígitos</label>
                <input
                  type="text"
                  maxLength={6}
                  inputMode="numeric"
                  required
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full py-2.5 tracking-[0.5em] text-center text-lg font-mono font-bold rounded-xl bg-white border border-slate-300 text-oxford-900 focus:border-clinical-600 focus:ring-2 focus:ring-clinical-500/20 outline-none"
                />
                {errores.codigo && <span className="text-[11px] text-coral-600 mt-0.5 block">{errores.codigo}</span>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-oxford-900 mb-1">Nueva contraseña</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={16}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="8-16 caracteres: mayúscula, número y símbolo"
                  className={inputBase}
                />
                {errores.password && <span className="text-[11px] text-coral-600 mt-0.5 block">{errores.password}</span>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-oxford-900 mb-1">Confirmar contraseña</label>
                <input
                  type="password"
                  required
                  maxLength={16}
                  autoComplete="new-password"
                  value={confirmarPassword}
                  onChange={(e) => setConfirmarPassword(e.target.value)}
                  placeholder="Repita su nueva contraseña"
                  className={inputBase}
                />
                {errores.confirmarPassword && (
                  <span className="text-[11px] text-coral-600 mt-0.5 block">{errores.confirmarPassword}</span>
                )}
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
                Restablecer contraseña
              </button>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => solicitarCodigo()}
                  className="font-semibold text-clinical-700 hover:underline disabled:opacity-50"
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
