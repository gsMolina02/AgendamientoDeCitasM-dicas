import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AuthLayout from '../components/AuthLayout';
import Campo from '../components/Campo';
import Icono from '../components/Icono';

// RF-008: Autenticación e inicio de sesión.
export default function Login() {
  const { iniciarSesion } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [pendienteVerificar, setPendienteVerificar] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const cambiar = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function enviar(e) {
    e.preventDefault();
    setError(null);
    setPendienteVerificar(false);
    setEnviando(true);
    try {
      await iniciarSesion(form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(err.message);
      setPendienteVerificar(err.detalles?.estado === 'pendiente' && err.detalles?.rol === 'paciente');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <AuthLayout titulo="Iniciar sesión" subtitulo="Ingrese sus credenciales para acceder a su cuenta.">
      <form onSubmit={enviar}>
        <Campo
          label="Correo electrónico"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="nombre@correo.com"
          value={form.email}
          onChange={cambiar}
          required
        />
        <Campo
          label="Contraseña"
          name="password"
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={cambiar}
          required
        />
        {error && (
          <div className="alerta error">
            <Icono nombre="alerta" />
            <span>
              {error}
              {pendienteVerificar && (
                <>
                  {' '}
                  <Link to={`/verificar?email=${encodeURIComponent(form.email)}`}>Ingresar código</Link>
                </>
              )}
            </span>
          </div>
        )}
        <button className="boton-primario bloque" disabled={enviando}>
          {enviando ? 'Ingresando…' : 'Ingresar'}
        </button>
      </form>
      <p className="auth-pie">
        ¿No tiene una cuenta? <Link to="/registro">Regístrese como paciente</Link>
      </p>
    </AuthLayout>
  );
}
