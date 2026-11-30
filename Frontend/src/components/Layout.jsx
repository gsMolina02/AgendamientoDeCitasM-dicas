import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Estructura común de los paneles: barra superior + menú lateral.
// enlaces: [{ to: '/admin', label: 'Inicio', end: true }, ...]
export default function Layout({ enlaces, children }) {
  const { usuario, cerrarSesion } = useAuth();

  return (
    <div className="panel">
      <header className="barra">
        <strong className="marca">CitasMed</strong>
        <span className="usuario-barra">
          <span className="avatar">{usuario.nombres.charAt(0)}</span>
          <span className="solo-escritorio">
            {usuario.nombres} <small>({usuario.rol})</small>
          </span>
          <button className="secundario" onClick={cerrarSesion}>
            Cerrar sesión
          </button>
        </span>
      </header>
      <div className="panel-cuerpo">
        <nav className="menu-lateral">
          {enlaces.map((e) => (
            <NavLink key={e.to} to={e.to} end={e.end}>
              <span aria-hidden="true">{e.icono}</span> {e.label}
            </NavLink>
          ))}
        </nav>
        <main className="panel-contenido">{children}</main>
      </div>
    </div>
  );
}
