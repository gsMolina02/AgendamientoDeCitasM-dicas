const TEXTOS = {
  activa: 'Activa',
  pendiente: 'Pendiente',
  inactiva: 'Inactiva',
  rechazada: 'Rechazada',
  paciente: 'Paciente',
  medico: 'Médico',
  admin: 'Administrador',
};

// Indicador de estado o rol.
export default function Etiqueta({ valor }) {
  return (
    <span className={`etiqueta etiqueta-${valor}`}>
      <span className="etiqueta-punto" />
      {TEXTOS[valor] || valor}
    </span>
  );
}
