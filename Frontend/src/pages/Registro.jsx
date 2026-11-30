import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import AuthLayout from '../components/AuthLayout';
import Campo from '../components/Campo';
import Icono from '../components/Icono';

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
    <AuthLayout ancho titulo="Crear cuenta de paciente" subtitulo="Complete sus datos. Le enviaremos un código para verificar su correo.">
      <form onSubmit={enviar} className="rejilla">
        <h3 className="grupo-titulo completa">Datos personales</h3>
        {campo('nombres', 'Nombres completos', { autoComplete: 'name' })}
        {campo('cedula', 'Cédula de identidad', { inputMode: 'numeric', maxLength: 10 })}
        {campo('fechaNacimiento', 'Fecha de nacimiento', { type: 'date' })}
        {campo('telefono', 'Teléfono', { inputMode: 'tel', maxLength: 10, autoComplete: 'tel' })}
        <div className="completa">{campo('direccion', 'Dirección', { autoComplete: 'street-address' })}</div>

        <h3 className="grupo-titulo completa">Datos de acceso</h3>
        <div className="completa">{campo('email', 'Correo electrónico', { type: 'email', autoComplete: 'email' })}</div>
        {campo('password', 'Contraseña', { type: 'password', minLength: 8, maxLength: 16, autoComplete: 'new-password' })}
        {campo('confirmarPassword', 'Confirmar contraseña', { type: 'password', maxLength: 16, autoComplete: 'new-password' })}
        <p className="ayuda completa">Entre 8 y 16 caracteres, con al menos un carácter especial (por ejemplo: # $ @ !).</p>

        {error && (
          <div className="alerta error completa">
            <Icono nombre="alerta" />
            <span>{error}</span>
          </div>
        )}
        <button className="boton-primario bloque completa" disabled={enviando}>
          {enviando ? 'Creando cuenta…' : 'Crear cuenta'}
        </button>
      </form>
      <p className="auth-pie">
        ¿Ya tiene una cuenta? <Link to="/login">Iniciar sesión</Link>
      </p>
    </AuthLayout>
  );
}
