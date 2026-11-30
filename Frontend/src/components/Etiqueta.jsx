const TEXTOS = {
  activa: 'Activa',
  pendiente: 'Pendiente',
  inactiva: 'Inactiva',
  rechazada: 'Rechazada',
  paciente: 'Paciente',
  medico: 'Médico',
  admin: 'Admin',
};

// Pastilla de color para estados y roles.
export default function Etiqueta({ valor }) {
  return <span className={`etiqueta etiqueta-${valor}`}>{TEXTOS[valor] || valor}</span>;
}
