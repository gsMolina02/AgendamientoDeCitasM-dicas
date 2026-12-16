import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Eye,
  EyeOff,
  HeartPulse,
  Loader2,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

const REGISTRO_INICIAL = {
  nombres: '',
  fechaNacimiento: '',
  email: '',
  direccion: '',
  cedula: '',
  telefono: '',
  password: '',
  confirmarPassword: '',
};

function calcularFuerzaPassword(val) {
  let score = 0;
  if (val.length >= 8) score += 1;
  if (/[0-9]/.test(val)) score += 1;
  if (/[^A-Za-z0-9]/.test(val)) score += 1;
  if (score === 0) return { pct: '0%', color: 'bg-slate-300', texto: 'Entre 8 y 16 caracteres, con al menos un carácter especial (# $ @ !).' };
  if (score === 1) return { pct: '33%', color: 'bg-coral-500', texto: 'Seguridad baja: agregue números o símbolos' };
  if (score === 2) return { pct: '66%', color: 'bg-amber-400', texto: 'Seguridad media: agregue al menos un carácter especial' };
  return { pct: '100%', color: 'bg-clinical-600', texto: 'Seguridad alta (cumple los requisitos)' };
}

const inputBase =
  'w-full px-3 py-2.5 text-sm rounded-xl bg-white border border-slate-300 text-oxford-900 placeholder-slate-400 focus:border-clinical-600 focus:ring-2 focus:ring-clinical-500/20 outline-none transition';

// RF-008 (Inicio de sesión) y RF-001 (Registro de paciente).
export default function AuthPortal({ initialMode = 'login' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { iniciarSesion } = useAuth();

  const [mode, setMode] = useState(location.pathname === '/registro' ? 'register' : initialMode);

  // Estado de inicio de sesión
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState(null);
  const [pendienteVerificar, setPendienteVerificar] = useState(false);
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  // Estado de registro de paciente
  const [form, setForm] = useState(REGISTRO_INICIAL);
  const [errores, setErrores] = useState({});
  const [regError, setRegError] = useState(null);
  const [regSubmitting, setRegSubmitting] = useState(false);

  useEffect(() => {
    setMode(location.pathname === '/registro' ? 'register' : 'login');
  }, [location.pathname]);

  const strength = calcularFuerzaPassword(form.password);

  function switchMode(next) {
    setMode(next);
    setLoginError(null);
    setPendienteVerificar(false);
    setRegError(null);
    setErrores({});
    navigate(next === 'register' ? '/registro' : '/login', { replace: true });
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    setLoginError(null);
    setPendienteVerificar(false);
    setLoginSubmitting(true);
    try {
      await iniciarSesion(loginEmail.trim(), loginPassword);
      navigate('/');
    } catch (err) {
      setLoginError(err.message);
      setPendienteVerificar(err.detalles?.estado === 'pendiente' && err.detalles?.rol === 'paciente');
    } finally {
      setLoginSubmitting(false);
    }
  }

  async function handleRegisterSubmit(e) {
    e.preventDefault();
    setRegError(null);
    setErrores({});
    if (form.password !== form.confirmarPassword) {
      setErrores({ confirmarPassword: 'Las contraseñas no coinciden' });
      return;
    }
    setRegSubmitting(true);
    try {
      const d = await api('/auth/registro', { method: 'POST', body: form });
      navigate(`/verificar?email=${encodeURIComponent(d.email)}`, { state: { mensaje: d.mensaje } });
    } catch (err) {
      setRegError(err.message);
      setErrores(err.detalles || {});
    } finally {
      setRegSubmitting(false);
    }
  }

  const updateField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrores((prev) => ({ ...prev, [name]: undefined }));
  };

  const recuperarUrl = loginEmail.trim()
    ? `/recuperar?email=${encodeURIComponent(loginEmail.trim())}`
    : '/recuperar';

  return (
    <section className="flex-1 bg-slate-50 flex flex-col items-center justify-center p-4 sm:p-6 min-h-screen">
      <div className={`${mode === 'register' ? 'max-w-lg' : 'max-w-md'} w-full transition-all duration-200`}>
        {/* Marca sobria */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-11 h-11 rounded-xl bg-oxford-900 text-clinical-400 flex items-center justify-center shadow-sm mb-3">
            <HeartPulse className="w-6 h-6" />
          </div>
          <span className="font-extrabold text-base tracking-tight text-oxford-900">MedGeneral</span>
          <span className="text-xs text-slate-500 mt-0.5">Sistema de Gestión de Citas Médicas</span>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
          <div className="mb-5">
            <h1 className="text-lg sm:text-xl font-bold text-oxford-900">
              {mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta de paciente'}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {mode === 'login'
                ? 'Ingrese sus credenciales para acceder a su cuenta.'
                : 'Complete sus datos. Le enviaremos un código de verificación a su correo.'}
            </p>
          </div>

          {/* Conmutador Acceso vs Registro */}
          <div className="grid grid-cols-2 p-1 bg-slate-100 border border-slate-200 rounded-xl mb-6 text-xs font-semibold">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2 rounded-lg transition flex items-center justify-center gap-1.5 ${
                mode === 'login' ? 'bg-white text-oxford-900 shadow-sm font-bold' : 'text-slate-500 hover:text-oxford-900'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" /> Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`py-2 rounded-lg transition flex items-center justify-center gap-1.5 ${
                mode === 'register' ? 'bg-white text-oxford-900 shadow-sm font-bold' : 'text-slate-500 hover:text-oxford-900'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" /> Crear cuenta
            </button>
          </div>

          {/* FORMULARIO 1: INICIO DE SESIÓN (RF-008) */}
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-oxford-900 mb-1.5">Correo electrónico</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </span>
                  <input
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    required
                    autoComplete="email"
                    placeholder="nombre@correo.com"
                    className={`${inputBase} pl-10`}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-oxford-900">Contraseña</label>
                  <Link to={recuperarUrl} className="text-xs font-semibold text-clinical-700 hover:underline">
                    ¿Olvidaste tu contraseña?
                  </Link>
                </div>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    placeholder="Ingrese su contraseña"
                    className={`${inputBase} pl-10 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-oxford-900 transition"
                    title="Mostrar/ocultar contraseña"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {loginError && (
                <div className="p-3 rounded-xl bg-coral-50 border border-coral-200 text-coral-700 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-coral-600 shrink-0 mt-0.5" />
                  <span>
                    {loginError}
                    {pendienteVerificar && (
                      <>
                        {' '}
                        <Link
                          to={`/verificar?email=${encodeURIComponent(loginEmail)}`}
                          className="text-clinical-700 font-bold underline"
                        >
                          Ingresar código
                        </Link>
                      </>
                    )}
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={loginSubmitting}
                className="w-full py-2.5 px-4 rounded-xl bg-clinical-600 hover:bg-clinical-700 disabled:opacity-60 text-white font-bold text-sm transition flex items-center justify-center gap-2"
              >
                {loginSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                <span>{loginSubmitting ? 'Ingresando…' : 'Iniciar sesión'}</span>
              </button>
            </form>
          )}

          {/* FORMULARIO 2: REGISTRO DE PACIENTE (RF-001) */}
          {mode === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-oxford-900 mb-1">Nombres completos</label>
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    placeholder="Nombres y apellidos"
                    value={form.nombres}
                    onChange={(e) => updateField('nombres', e.target.value)}
                    className={inputBase}
                  />
                  {errores.nombres && <span className="text-[11px] text-coral-600 mt-0.5 block">{errores.nombres}</span>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-oxford-900 mb-1">Cédula de identidad</label>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10 dígitos"
                    value={form.cedula}
                    onChange={(e) => updateField('cedula', e.target.value.replace(/\D/g, ''))}
                    className={inputBase}
                  />
                  {form.cedula.length === 10 && !errores.cedula && (
                    <span className="text-[11px] text-clinical-700 mt-0.5 block">10 dígitos ingresados</span>
                  )}
                  {errores.cedula && <span className="text-[11px] text-coral-600 mt-0.5 block">{errores.cedula}</span>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-oxford-900 mb-1">Fecha de nacimiento</label>
                  <input
                    type="date"
                    required
                    value={form.fechaNacimiento}
                    onChange={(e) => updateField('fechaNacimiento', e.target.value)}
                    className={inputBase}
                  />
                  {errores.fechaNacimiento && (
                    <span className="text-[11px] text-coral-600 mt-0.5 block">{errores.fechaNacimiento}</span>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-oxford-900 mb-1">Teléfono</label>
                  <input
                    type="tel"
                    required
                    inputMode="tel"
                    maxLength={10}
                    autoComplete="tel"
                    placeholder="099xxxxxxx"
                    value={form.telefono}
                    onChange={(e) => updateField('telefono', e.target.value.replace(/\D/g, ''))}
                    className={inputBase}
                  />
                  {errores.telefono && <span className="text-[11px] text-coral-600 mt-0.5 block">{errores.telefono}</span>}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-oxford-900 mb-1">Dirección</label>
                <input
                  type="text"
                  required
                  placeholder="Dirección de domicilio"
                  autoComplete="street-address"
                  value={form.direccion}
                  onChange={(e) => updateField('direccion', e.target.value)}
                  className={inputBase}
                />
                {errores.direccion && <span className="text-[11px] text-coral-600 mt-0.5 block">{errores.direccion}</span>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-oxford-900 mb-1">Correo electrónico</label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="nombre@correo.com"
                  value={form.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  className={inputBase}
                />
                {errores.email && <span className="text-[11px] text-coral-600 mt-0.5 block">{errores.email}</span>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-oxford-900 mb-1">Contraseña</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={16}
                    autoComplete="new-password"
                    placeholder="8-16 caracteres + símbolo"
                    value={form.password}
                    onChange={(e) => updateField('password', e.target.value)}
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
                    placeholder="Repita su contraseña"
                    value={form.confirmarPassword}
                    onChange={(e) => updateField('confirmarPassword', e.target.value)}
                    className={inputBase}
                  />
                  {errores.confirmarPassword && (
                    <span className="text-[11px] text-coral-600 mt-0.5 block">{errores.confirmarPassword}</span>
                  )}
                </div>
              </div>

              <div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div className={`h-full ${strength.color} transition-all duration-300`} style={{ width: strength.pct }} />
                </div>
                <span className="text-[11px] text-slate-500 mt-1 block">{strength.texto}</span>
              </div>

              {regError && (
                <div className="p-3 rounded-xl bg-coral-50 border border-coral-200 text-coral-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-coral-600 shrink-0" />
                  <span>{regError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={regSubmitting}
                className="w-full py-2.5 px-4 rounded-xl bg-clinical-600 hover:bg-clinical-700 disabled:opacity-60 text-white font-bold text-sm transition flex items-center justify-center gap-2 mt-1"
              >
                {regSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                {regSubmitting ? 'Creando cuenta…' : 'Crear cuenta'}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
