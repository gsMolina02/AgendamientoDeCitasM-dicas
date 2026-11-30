import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icono, { Logo } from './Icono';
import Avatar from './Avatar';
import { ROLES } from '../utils/formato';

// Estructura común de los paneles: menú lateral + contenido.
// enlaces: [{ to: '/admin', label: 'Inicio', icono: 'inicio', end: true }, ...]
export default function Layout({ seccion = 'Menú', enlaces, children }) {
  const { usuario, cerrarSesion } = useAuth();

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-marca">
          <Logo tamano={30} />
          <span>CitasMed</span>
        </div>

        <span className="sidebar-seccion">{seccion}</span>
        <nav className="sidebar-nav">
          {enlaces.map((e) => (
            <NavLink key={e.to} to={e.to} end={e.end}>
              <Icono nombre={e.icono} />
              <span>{e.label}</span>
              {e.contador > 0 && <span className="nav-contador">{e.contador}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-usuario">
          <Avatar nombre={usuario.nombres} tamano="sm" />
          <div className="sidebar-usuario-texto">
            <strong>{usuario.nombres}</strong>
            <span>{ROLES[usuario.rol]}</span>
          </div>
          <button className="boton-icono" onClick={cerrarSesion} title="Cerrar sesión" aria-label="Cerrar sesión">
            <Icono nombre="salir" />
          </button>
        </div>
      </aside>

      <main className="contenido">{children}</main>
    </div>
  );
}

export function Cabecera({ titulo, subtitulo, children }) {
  return (
    <header className="cabecera">
      <div>
        <h1>{titulo}</h1>
        {subtitulo && <p>{subtitulo}</p>}
      </div>
      {children && <div className="cabecera-acciones">{children}</div>}
    </header>
  );
}
