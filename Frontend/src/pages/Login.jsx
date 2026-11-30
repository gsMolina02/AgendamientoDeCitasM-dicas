import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Campo from '../components/Campo';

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
    <div className="tarjeta">
      <h1>Iniciar sesión</h1>
      <form onSubmit={enviar}>
        <Campo label="Correo electrónico" name="email" type="email" value={form.email} onChange={cambiar} required />
        <Campo label="Contraseña" name="password" type="password" value={form.password} onChange={cambiar} required />
        {error && <p className="alerta error">{error}</p>}
        {pendienteVerificar && (
          <p>
            <Link to={`/verificar?email=${encodeURIComponent(form.email)}`}>Ingresar código de activación</Link>
          </p>
        )}
        <button disabled={enviando}>{enviando ? 'Ingresando...' : 'Ingresar'}</button>
      </form>
      <p className="pie">
        ¿No tienes cuenta? <Link to="/registro">Regístrate como paciente</Link>
      </p>
    </div>
  );
}
