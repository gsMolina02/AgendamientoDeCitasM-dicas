import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import Campo from '../components/Campo';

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
      const d = await api('/auth/verificar', { method: 'POST', body: { email, codigo } });
      setInfo(d.mensaje);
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
      <div className="tarjeta">
        <h1>¡Cuenta activada!</h1>
        <p className="alerta ok">{info}</p>
        <Link className="boton" to="/login">
          Ir a iniciar sesión
        </Link>
      </div>
    );
  }

  return (
    <div className="tarjeta">
      <h1>Verificar cuenta</h1>
      {info && <p className="alerta ok">{info}</p>}
      <form onSubmit={verificar}>
        <Campo label="Correo electrónico" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Campo
          label="Código de activación (6 dígitos)"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
          inputMode="numeric"
          maxLength={6}
          required
        />
        {error && <p className="alerta error">{error}</p>}
        <button>Activar cuenta</button>
      </form>
      <p className="pie">
        {expirado ? '¿Tu código expiró? ' : '¿No recibiste el código? '}
        <button type="button" className="enlace" onClick={reenviar} disabled={!email}>
          Reenviar código
        </button>
      </p>
    </div>
  );
}
