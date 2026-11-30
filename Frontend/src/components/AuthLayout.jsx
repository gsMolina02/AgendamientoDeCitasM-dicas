import Icono, { Logo } from './Icono';

const PUNTOS = [
  ['calendario', 'Agenda en línea', 'Reserve con su médico de medicina general en pocos pasos.'],
  ['reloj', 'Recordatorios automáticos', 'Avisos por correo 24 horas antes de cada cita.'],
  ['escudo', 'Datos protegidos', 'Credenciales cifradas y acceso según su rol.'],
];

// Pantalla dividida para login, registro y verificación.
export default function AuthLayout({ titulo, subtitulo, ancho = false, children }) {
  return (
    <div className="auth">
      <aside className="auth-marca">
        <div className="auth-logo">
          <Logo tamano={36} />
          <span>CitasMed</span>
        </div>
        <div className="auth-mensaje">
          <h2>Gestión de citas médicas, simple y segura.</h2>
          <ul>
            {PUNTOS.map(([icono, t, d]) => (
              <li key={t}>
                <span className="auth-punto-icono">
                  <Icono nombre={icono} />
                </span>
                <div>
                  <strong>{t}</strong>
                  <p>{d}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <small>© {new Date().getFullYear()} CitasMed</small>
      </aside>

      <section className="auth-formulario">
        <div className={`auth-caja ${ancho ? 'ancha' : ''}`}>
          <div className="auth-logo movil">
            <Logo tamano={30} />
            <span>CitasMed</span>
          </div>
          <h1>{titulo}</h1>
          {subtitulo && <p className="auth-subtitulo">{subtitulo}</p>}
          {children}
        </div>
      </section>
    </div>
  );
}
