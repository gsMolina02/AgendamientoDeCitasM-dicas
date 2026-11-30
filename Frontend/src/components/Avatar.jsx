import { iniciales } from '../utils/formato';

const TONOS = ['azul', 'verde', 'violeta', 'ambar', 'cian'];

export default function Avatar({ nombre, tamano = 'md' }) {
  const tono = TONOS[[...nombre].reduce((a, c) => a + c.charCodeAt(0), 0) % TONOS.length];
  return <span className={`avatar avatar-${tamano} avatar-${tono}`}>{iniciales(nombre)}</span>;
}
