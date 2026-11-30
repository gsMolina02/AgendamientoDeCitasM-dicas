import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import AuthLayout from '../components/AuthLayout';
import Campo from '../components/Campo';
import Icono from '../components/Icono';

// RF-001 pasos 9-10: confirmación de la cuenta con el código enviado por correo.
export default function Verificar() {
  const [params] = useSearchParams();
  const location = useLocation();
  const [email, setEmail] = useState(params.get('email') || '');
  const [codigo, setCodigo] = useState('');
  const [info, setInfo] = useState(location.state?.mensaje || null);
  const [error, setError] = useState(null);
  const [expirado, setExpirado] = useState(false);
  const [activada, setActivada] = useState(false);

  async function verificar(e) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    try {
      await api('/auth/verificar', { method: 'POST', body: { email, codigo } });
      setActivada(true);
    } catch (err) {
      setError(err.message);
      setExpirado(err.status === 410);
    }
  }

  async function reenviar() {
    setError(null);
    try {
      const d = await api('/auth/reenviar-codigo', { method: 'POST', body: { email } });
      setInfo(d.mensaje);
      setExpirado(false);
    } catch (err) {
      setError(err.message);
    }
  }

  if (activada) {
    return (
      <AuthLayout titulo="Cuenta verificada" subtitulo="Su cuenta está activa. Ya puede iniciar sesión.">
        <div className="exito-icono">
          <Icono nombre="check" tamano={28} />
        </div>
        <Link className="boton-primario bloque" to="/login">
          Ir a iniciar sesión
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout titulo="Verifique su correo" subtitulo="Ingrese el código de 6 dígitos que enviamos a su correo electrónico.">
      {info && (
        <div className="alerta info">
          <Icono nombre="check" />
          <span>{info}</span>
        </div>
      )}
      <form onSubmit={verificar}>
        <Campo label="Correo electrónico" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Campo
          label="Código de verificación"
          className="codigo"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000000"
          maxLength={6}
          required
        />
        {error && (
          <div className="alerta error">
            <Icono nombre="alerta" />
            <span>{error}</span>
          </div>
        )}
        <button className="boton-primario bloque">Verificar cuenta</button>
      </form>
      <p className="auth-pie">
        {expirado ? '¿Su código expiró? ' : '¿No recibió el código? '}
        <button type="button" className="boton-enlace" onClick={reenviar} disabled={!email}>
          Reenviar código
        </button>
      </p>
    </AuthLayout>
  );
}
