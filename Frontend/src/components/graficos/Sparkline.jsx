// Mini tendencia para los indicadores (una serie, sin ejes).
export default function Sparkline({ datos, ancho = 120, alto = 36 }) {
  if (datos.length < 2) return null;
  const max = Math.max(...datos);
  const min = Math.min(...datos);
  const rango = max - min || 1;
  const pts = datos.map((v, i) => [
    (i / (datos.length - 1)) * (ancho - 4) + 2,
    alto - 3 - ((v - min) / rango) * (alto - 6),
  ]);
  const linea = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  const area = `${linea}L${pts.at(-1)[0]},${alto}L${pts[0][0]},${alto}Z`;

  return (
    <svg className="sparkline" width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} aria-hidden="true">
      <path d={area} className="sparkline-area" />
      <path d={linea} className="sparkline-linea" />
      <circle cx={pts.at(-1)[0]} cy={pts.at(-1)[1]} r="3" className="sparkline-punto" />
    </svg>
  );
}
