import { useAuth } from '../context/AuthContext';

const TITULOS = { paciente: 'Panel del paciente', medico: 'Panel del médico', admin: 'Panel de administración' };

// Panel principal según el rol (RF-008 paso 4). Los módulos de cada rol se agregarán aquí.
export default function Dashboard() {
  const { usuario, cerrarSesion } = useAuth();

  return (
    <div className="contenedor">
      <header className="barra">
        <strong>CitasMed</strong>
        <span>
          {usuario.nombres} ({usuario.rol})
          <button className="secundario" onClick={cerrarSesion}>
            Cerrar sesión
          </button>
        </span>
      </header>
      <main>
        <h1>{TITULOS[usuario.rol]}</h1>
        <p>Bienvenido/a, {usuario.nombres}.</p>
        <p className="ayuda">Los módulos de este panel están en construcción.</p>
      </main>
    </div>
  );
}
