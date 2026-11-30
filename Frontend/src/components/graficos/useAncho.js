import { useEffect, useRef, useState } from 'react';

// Mide el ancho del contenedor para dibujar el SVG en píxeles reales (el texto no se deforma).
export default function useAncho(inicial = 600) {
  const ref = useRef(null);
  const [ancho, setAncho] = useState(inicial);

  useEffect(() => {
    if (!ref.current) return undefined;
    const obs = new ResizeObserver(([e]) => setAncho(Math.max(240, Math.floor(e.contentRect.width))));
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  return [ref, ancho];
}
