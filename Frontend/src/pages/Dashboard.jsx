import { useAuth } from '../context/AuthContext';
import Layout from '../components/Layout';

const TITULOS = { paciente: 'Panel del paciente', medico: 'Panel del médico' };

// Panel provisional para paciente y médico. Sus módulos se agregarán aquí.
export default function Dashboard() {
  const { usuario } = useAuth();

  return (
    <Layout enlaces={[{ to: '/', label: 'Inicio', icono: '🏠', end: true }]}>
      <h1>{TITULOS[usuario.rol]}</h1>
      <p>Bienvenido/a, {usuario.nombres}.</p>
      <p className="ayuda">Los módulos de este panel están en construcción.</p>
    </Layout>
  );
}
