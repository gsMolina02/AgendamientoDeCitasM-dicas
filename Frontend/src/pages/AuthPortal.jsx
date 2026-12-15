import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  RotateCcw,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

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
  if (score === 0) return { pct: '0%', color: 'bg-coral-500', texto: 'Entre 8 y 16 caracteres, con al menos un carácter especial (# $ @ !).' };
  if (score === 1) return { pct: '33%', color: 'bg-coral-500', texto: 'Seguridad baja: agregue números o símbolos' };
  if (score === 2) return { pct: '66%', color: 'bg-amber-400', texto: 'Seguridad media: agregue al menos un carácter especial' };
  return { pct: '100%', color: 'bg-clinical-400', texto: 'Seguridad alta (cumple los requisitos)' };
}

// RF-008 (Inicio de sesión) y RF-001 (Registro de paciente).
export default function AuthPortal({ initialMode = 'login' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { iniciarSesion } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState(location.pathname === '/registro' ? 'register' : initialMode);

  // Estado de inicio de sesión (sin datos quemados)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState(null);
  const [pendienteVerificar, setPendienteVerificar] = useState(false);
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  // Estado de registro de paciente (sin datos quemados)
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

  const updateField = (name, value) => setForm((prev) => ({ ...prev, [name]: value }));

  return (
    <section className="flex-1 hero-medical-bg flex items-center justify-center p-4 sm:p-6 lg:p-8 min-h-screen relative overflow-hidden">
      {/* Elementos luminosos decorativos */}
      <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-96 h-96 bg-clinical-500/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 left-1/4 w-80 h-80 bg-oxford-800/40 rounded-full blur-3xl pointer-events-none" />

      <div className={`${mode === 'register' ? 'max-w-lg' : 'max-w-md'} w-full relative z-10 mt-6 transition-all duration-300`}>
        <div className="hologram-glass-card rounded-[28px] p-6 sm:p-8 text-white relative">
          {/* Insignia Circular Superior */}
          <div className="w-16 h-16 mx-auto -mt-14 mb-3 rounded-full bg-oxford-900/90 border-2 border-clinical-400/80 shadow-[0_0_20px_rgba(20,184,166,0.35)] flex items-center justify-center text-clinical-300 backdrop-blur-md">
            <User className="w-8 h-8 text-clinical-300" />
          </div>

          <div className="text-center mb-5">
            <h1 className="font-bold text-xs text-clinical-400 font-mono tracking-widest uppercase drop-shadow-sm">
              MEDGENERAL · SISTEMA DE GESTIÓN CLÍNICA
            </h1>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white mt-1">
              {mode === 'login' ? 'Portal de Acceso' : 'Crear Cuenta de Paciente'}
            </h2>
            <p className="text-[11px] text-slate-300 mt-0.5">
              {mode === 'login'
                ? 'Ingrese sus credenciales para acceder a su cuenta.'
                : 'Complete sus datos. Le enviaremos un código para verificar su correo.'}
            </p>
          </div>

          {/* Conmutador Acceso vs Registro */}
          <div className="grid grid-cols-2 p-1 bg-oxford-900/70 border border-slate-700/60 rounded-xl mb-5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2 rounded-lg transition flex items-center justify-center gap-1.5 ${
                mode === 'login' ? 'bg-clinical-600 text-white shadow font-bold' : 'text-slate-300 hover:text-white'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" /> Iniciar Sesión
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`py-2 rounded-lg transition flex items-center justify-center gap-1.5 ${
                mode === 'register' ? 'bg-clinical-600 text-white shadow font-bold' : 'text-slate-300 hover:text-white'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" /> Crear Cuenta
            </button>
          </div>

          {/* FORMULARIO 1: INICIO DE SESIÓN (RF-008) */}
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Correo Electrónico</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-clinical-400">
                    <Mail className="w-4 h-4" />
                  </span>
                  <input
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    required
                    autoComplete="email"
                    placeholder="nombre@correo.com"
                    className="w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl bg-oxford-900/60 border border-slate-600/80 text-white placeholder-slate-400 focus:border-clinical-400 focus:ring-1 focus:ring-clinical-400 outline-none font-medium backdrop-blur-sm transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Contraseña</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-clinical-400">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    placeholder="Ingrese su contraseña"
                    className="w-full pl-10 pr-10 py-2.5 text-xs rounded-xl bg-oxford-900/60 border border-slate-600/80 text-white placeholder-slate-400 focus:border-clinical-400 focus:ring-1 focus:ring-clinical-400 outline-none font-medium backdrop-blur-sm transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-clinical-400 transition"
                    title="Mostrar/ocultar contraseña"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {loginError && (
                <div className="p-3 rounded-xl bg-coral-500/15 border border-coral-500/40 text-coral-100 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-coral-400 shrink-0 mt-0.5" />
                  <span>
                    {loginError}
                    {pendienteVerificar && (
                      <>
                        {' '}
                        <Link
                          to={`/verificar?email=${encodeURIComponent(loginEmail)}`}
                          className="text-clinical-300 font-bold underline"
                        >
                          Ingresar código
                        </Link>
                      </>
                    )}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="submit"
                  disabled={loginSubmitting}
                  className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-clinical-600 to-clinical-500 hover:from-clinical-500 hover:to-clinical-400 disabled:opacity-60 text-white font-bold text-xs shadow-lg shadow-clinical-500/25 transition flex items-center justify-center gap-1.5 active:scale-[0.98]"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{loginSubmitting ? 'Ingresando…' : 'Iniciar Sesión'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginEmail('');
                    setLoginPassword('');
                    setLoginError(null);
                    setPendienteVerificar(false);
                    showToast('Campos reiniciados.', 'info');
                  }}
                  className="py-2.5 px-3 rounded-xl bg-oxford-900/80 hover:bg-oxford-850 text-slate-300 hover:text-white border border-slate-700 font-bold text-xs transition flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Limpiar</span>
                </button>
              </div>
            </form>
          )}

          {/* FORMULARIO 2: REGISTRO DE PACIENTE (RF-001) */}
          {mode === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-300 mb-1">Nombres Completos</label>
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    placeholder="Nombres y apellidos"
                    value={form.nombres}
                    onChange={(e) => updateField('nombres', e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-oxford-900/60 border border-slate-600 text-white placeholder-slate-500 focus:border-clinical-400 outline-none"
                  />
                  {errores.nombres && <span className="text-[10px] text-coral-400 mt-0.5 block">{errores.nombres}</span>}
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-300 mb-1">Cédula de Identidad</label>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10 dígitos"
                    value={form.cedula}
                    onChange={(e) => updateField('cedula', e.target.value.replace(/\D/g, ''))}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-oxford-900/60 border border-slate-600 text-white placeholder-slate-500 focus:border-clinical-400 outline-none"
                  />
                  {form.cedula.length === 10 && !errores.cedula && (
                    <span className="text-[9px] text-clinical-400 mt-0.5 block">10 dígitos ingresados</span>
                  )}
                  {errores.cedula && <span className="text-[10px] text-coral-400 mt-0.5 block">{errores.cedula}</span>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-300 mb-1">Fecha de Nacimiento</label>
                  <input
                    type="date"
                    required
                    value={form.fechaNacimiento}
                    onChange={(e) => updateField('fechaNacimiento', e.target.value)}
                    className="w-full px-2.5 py-2 text-xs rounded-xl bg-oxford-900/60 border border-slate-600 text-white focus:border-clinical-400 outline-none"
                  />
                  {errores.fechaNacimiento && (
                    <span className="text-[10px] text-coral-400 mt-0.5 block">{errores.fechaNacimiento}</span>
                  )}
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-300 mb-1">Teléfono</label>
                  <input
                    type="tel"
                    required
                    inputMode="tel"
                    maxLength={10}
                    autoComplete="tel"
                    placeholder="099xxxxxxx"
                    value={form.telefono}
                    onChange={(e) => updateField('telefono', e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-oxford-900/60 border border-slate-600 text-white placeholder-slate-500 focus:border-clinical-400 outline-none"
                  />
                  {errores.telefono && <span className="text-[10px] text-coral-400 mt-0.5 block">{errores.telefono}</span>}
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-300 mb-1">Dirección</label>
                <input
                  type="text"
                  required
                  placeholder="Dirección de domicilio"
                  autoComplete="street-address"
                  value={form.direccion}
                  onChange={(e) => updateField('direccion', e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-oxford-900/60 border border-slate-600 text-white placeholder-slate-500 focus:border-clinical-400 outline-none"
                />
                {errores.direccion && <span className="text-[10px] text-coral-400 mt-0.5 block">{errores.direccion}</span>}
              </div>

              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-300 mb-1">Correo Electrónico</label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="nombre@correo.com"
                  value={form.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-oxford-900/60 border border-slate-600 text-white placeholder-slate-500 focus:border-clinical-400 outline-none"
                />
                {errores.email && <span className="text-[10px] text-coral-400 mt-0.5 block">{errores.email}</span>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-300 mb-1">Contraseña</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={16}
                    autoComplete="new-password"
                    placeholder="8-16 caracteres + símbolo"
                    value={form.password}
                    onChange={(e) => updateField('password', e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-oxford-900/60 border border-slate-600 text-white placeholder-slate-500 focus:border-clinical-400 outline-none"
                  />
                  {errores.password && <span className="text-[10px] text-coral-400 mt-0.5 block">{errores.password}</span>}
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-300 mb-1">Confirmar Contraseña</label>
                  <input
                    type="password"
                    required
                    maxLength={16}
                    autoComplete="new-password"
                    placeholder="Repita su contraseña"
                    value={form.confirmarPassword}
                    onChange={(e) => updateField('confirmarPassword', e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-oxford-900/60 border border-slate-600 text-white placeholder-slate-500 focus:border-clinical-400 outline-none"
                  />
                  {errores.confirmarPassword && (
                    <span className="text-[10px] text-coral-400 mt-0.5 block">{errores.confirmarPassword}</span>
                  )}
                </div>
              </div>

              <div>
                <div className="w-full bg-oxford-900 h-1.5 rounded-full overflow-hidden border border-slate-700">
                  <div className={`h-full ${strength.color} transition-all duration-300`} style={{ width: strength.pct }} />
                </div>
                <span className="text-[9px] text-slate-400 mt-0.5 block">{strength.texto}</span>
              </div>

              {regError && (
                <div className="p-2.5 rounded-xl bg-coral-500/15 border border-coral-500/40 text-coral-100 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-coral-400 shrink-0" />
                  <span>{regError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={regSubmitting}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-clinical-600 to-clinical-500 hover:from-clinical-500 hover:to-clinical-400 disabled:opacity-60 text-white font-bold text-xs transition shadow-md flex items-center justify-center gap-1.5 mt-2"
              >
                <ShieldCheck className="w-4 h-4" />
                {regSubmitting ? 'Creando cuenta…' : 'Crear cuenta'}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
