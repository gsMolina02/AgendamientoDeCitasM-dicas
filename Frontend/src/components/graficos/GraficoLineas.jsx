import { useState } from 'react';
import useAncho from './useAncho';

const MARGEN = { arriba: 12, derecha: 12, abajo: 28, izquierda: 36 };

function escalaBonita(max) {
  if (max <= 5) return [5, 1];
  const paso = Math.pow(10, Math.floor(Math.log10(max / 4)));
  const opciones = [1, 2, 5, 10].map((m) => m * paso);
  const p = opciones.find((o) => max / o <= 5) || opciones.at(-1);
  return [Math.ceil(max / p) * p, p];
}

const fmtCorto = (d) => d.toLocaleDateString('es-EC', { day: 'numeric', month: 'short' }).replace('.', '');
const fmtLargo = (d) => d.toLocaleDateString('es-EC', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');

/**
 * Gráfico de líneas con área para la primera serie, cuadrícula discreta y
 * tooltip con línea guía al pasar el cursor.
 * datos: [{ fecha: Date, ...valores }], series: [{ clave, nombre, color }]
 */
export default function GraficoLineas({ datos, series, alto = 280 }) {
  const [ref, ancho] = useAncho();
  const [activo, setActivo] = useState(null);

  const w = ancho - MARGEN.izquierda - MARGEN.derecha;
  const h = alto - MARGEN.arriba - MARGEN.abajo;
  const maxDato = Math.max(1, ...datos.flatMap((d) => series.map((s) => d[s.clave])));
  const [yMax, paso] = escalaBonita(maxDato);

  const x = (i) => MARGEN.izquierda + (datos.length === 1 ? w / 2 : (i / (datos.length - 1)) * w);
  const y = (v) => MARGEN.arriba + h - (v / yMax) * h;

  const ticksY = Array.from({ length: Math.round(yMax / paso) + 1 }, (_, i) => i * paso);
  const cadaX = Math.max(1, Math.ceil(datos.length / Math.max(2, Math.floor(w / 90))));
  const ticksX = datos.map((_, i) => i).filter((i) => (datos.length - 1 - i) % cadaX === 0);

  const camino = (clave) => datos.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[clave]).toFixed(1)}`).join('');
  const area = (clave) => `${camino(clave)}L${x(datos.length - 1)},${y(0)}L${x(0)},${y(0)}Z`;

  function mover(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left - MARGEN.izquierda;
    const i = Math.round((px / w) * (datos.length - 1));
    setActivo(Math.min(datos.length - 1, Math.max(0, i)));
  }

  const punto = activo !== null ? datos[activo] : null;
  const tooltipIzq = activo !== null && x(activo) > ancho - 180;

  return (
    <div className="grafico" ref={ref}>
      <svg
        width={ancho}
        height={alto}
        role="img"
        aria-label={`Gráfico de ${series.map((s) => s.nombre).join(' y ')} por día`}
        onMouseMove={mover}
        onMouseLeave={() => setActivo(null)}
      >
        <defs>
          <linearGradient id="relleno-serie" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={series[0].color} stopOpacity="0.18" />
            <stop offset="100%" stopColor={series[0].color} stopOpacity="0" />
          </linearGradient>
        </defs>

        {ticksY.map((t) => (
          <g key={t}>
            <line className="grafico-grid" x1={MARGEN.izquierda} x2={ancho - MARGEN.derecha} y1={y(t)} y2={y(t)} />
            <text className="grafico-eje" x={MARGEN.izquierda - 10} y={y(t)} dy="0.32em" textAnchor="end">
              {t}
            </text>
          </g>
        ))}
        {ticksX.map((i) => (
          <text key={i} className="grafico-eje" x={x(i)} y={alto - 8} textAnchor="middle">
            {fmtCorto(datos[i].fecha)}
          </text>
        ))}

        <path d={area(series[0].clave)} fill="url(#relleno-serie)" />
        {series.map((s) => (
          <path key={s.clave} d={camino(s.clave)} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        ))}

        {punto && (
          <g>
            <line className="grafico-guia" x1={x(activo)} x2={x(activo)} y1={MARGEN.arriba} y2={y(0)} />
            {series.map((s) => (
              <circle key={s.clave} cx={x(activo)} cy={y(punto[s.clave])} r="4.5" fill={s.color} stroke="#fff" strokeWidth="2" />
            ))}
          </g>
        )}
        <rect x={MARGEN.izquierda} y={MARGEN.arriba} width={w} height={h} fill="transparent" />
      </svg>

      {punto && (
        <div
          className="grafico-tooltip"
          style={{
            left: tooltipIzq ? undefined : x(activo) + 12,
            right: tooltipIzq ? ancho - x(activo) + 12 : undefined,
            top: MARGEN.arriba,
          }}
        >
          <strong>{fmtLargo(punto.fecha)}</strong>
          {series.map((s) => (
            <div key={s.clave} className="grafico-tooltip-fila">
              <span className="grafico-muestra" style={{ background: s.color }} />
              <span>{s.nombre}</span>
              <b>{punto[s.clave]}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
