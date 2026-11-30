import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import Campo from '../components/Campo';

const INICIAL = {
  nombres: '',
  fechaNacimiento: '',
  email: '',
  direccion: '',
  cedula: '',
  telefono: '',
  password: '',
  confirmarPassword: '',
};

// RF-001: Registro de cuenta de paciente.
export default function Registro() {
  const navigate = useNavigate();
  const [form, setForm] = useState(INICIAL);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);

  const cambiar = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function enviar(e) {
    e.preventDefault();
    setError(null);
    setErrores({});
    if (form.password !== form.confirmarPassword) {
      setErrores({ confirmarPassword: 'Las contraseñas no coinciden' });
      return;
    }
    setEnviando(true);
    try {
      const d = await api('/auth/registro', { method: 'POST', body: form });
      navigate(`/verificar?email=${encodeURIComponent(d.email)}`, { state: { mensaje: d.mensaje } });
    } catch (err) {
      setError(err.message);
      setErrores(err.detalles);
    } finally {
      setEnviando(false);
    }
  }

  const campo = (name, label, props = {}) => (
    <Campo label={label} name={name} value={form[name]} onChange={cambiar} error={errores[name]} required {...props} />
  );

  return (
    <div className="tarjeta ancha">
      <h1>Registro de paciente</h1>
      <form onSubmit={enviar} className="rejilla">
        {campo('nombres', 'Nombres completos')}
        {campo('fechaNacimiento', 'Fecha de nacimiento', { type: 'date' })}
        {campo('cedula', 'Cédula de identidad', { inputMode: 'numeric', maxLength: 10 })}
        {campo('telefono', 'Número de teléfono', { inputMode: 'tel', maxLength: 10 })}
        {campo('email', 'Correo electrónico', { type: 'email' })}
        {campo('direccion', 'Dirección')}
        {campo('password', 'Contraseña', { type: 'password', minLength: 8, maxLength: 16 })}
        {campo('confirmarPassword', 'Confirmar contraseña', { type: 'password', maxLength: 16 })}
        <p className="ayuda completa">La contraseña debe tener entre 8 y 16 caracteres e incluir un carácter especial.</p>
        {error && <p className="alerta error completa">{error}</p>}
        <button className="completa" disabled={enviando}>
          {enviando ? 'Registrando...' : 'Crear cuenta'}
        </button>
      </form>
      <p className="pie">
        ¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link>
      </p>
    </div>
  );
}
