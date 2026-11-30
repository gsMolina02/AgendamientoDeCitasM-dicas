import { useAuth } from '../context/AuthContext';
import Layout, { Cabecera } from '../components/Layout';
import Icono from '../components/Icono';

const SECCION = { paciente: 'Paciente', medico: 'Consultorio' };

// Panel provisional para paciente y médico. Sus módulos se agregarán aquí.
export default function Dashboard() {
  const { usuario } = useAuth();
  const nombre = usuario.nombres.split(' ')[0];

  return (
    <Layout seccion={SECCION[usuario.rol]} enlaces={[{ to: '/', label: 'Inicio', icono: 'inicio', end: true }]}>
      <Cabecera titulo={`Hola, ${nombre}`} subtitulo="Este es su panel principal." />
      <div className="caja">
        <div className="estado-vacio">
          <Icono nombre="calendario" tamano={32} />
          <strong>Aún no hay información para mostrar</strong>
          <span>Sus citas y su agenda aparecerán aquí.</span>
        </div>
      </div>
    </Layout>
  );
}
