import { useState } from 'react';
import { ExternalLink, LocateFixed, Loader2, Map as MapIcon, MapPin, Navigation, Search } from 'lucide-react';

function urlGoogleMaps(direccion) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(String(direccion || '').trim())}`;
}

function urlMapaEmbebido(direccion) {
  return `https://maps.google.com/maps?q=${encodeURIComponent(String(direccion || '').trim())}&z=16&output=embed`;
}

// Muestra la dirección del consultorio con acceso a Google Maps y mapa interactivo desplegable.
export function MapaConsultorio({ direccion, abiertoInicial = false, compacto = false }) {
  const [abierto, setAbierto] = useState(abiertoInicial);
  const texto = String(direccion || '').trim();
  if (!texto) return null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => setAbierto((v) => !v)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E5F4F0] hover:bg-clinical-100 text-[#0B2B26] font-semibold text-[11px] transition"
        >
          <MapIcon className="w-3 h-3 text-clinical-700" />
          {abierto ? 'Ocultar mapa' : 'Ver mapa'}
        </button>
        <a
          href={urlGoogleMaps(texto)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-stone-50 border border-stone-200 text-[#0B2B26] font-semibold text-[11px] transition"
        >
          <Navigation className="w-3 h-3 text-clinical-700" />
          Cómo llegar
          <ExternalLink className="w-2.5 h-2.5 text-stone-400" />
        </a>
      </div>

      {abierto && (
        <div className="rounded-2xl overflow-hidden border border-stone-200 bg-stone-100 shadow-sm">
          <iframe
            title={`Ubicación: ${texto}`}
            src={urlMapaEmbebido(texto)}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className={`w-full border-0 ${compacto ? 'h-44' : 'h-56'}`}
          />
        </div>
      )}
    </div>
  );
}

// Selector interactivo de dirección precisa para el consultorio médico (GPS + búsqueda Nominatim + mapa).
export function SelectorUbicacionConsultorio({ value, onChange, error, inputClassName }) {
  const [buscando, setBuscando] = useState(false);
  const [gpsCargando, setGpsCargando] = useState(false);
  const [sugerencias, setSugerencias] = useState([]);
  const [mostrarMapa, setMostrarMapa] = useState(false);
  const [aviso, setAviso] = useState(null);

  async function buscarDireccion() {
    const q = String(value || '').trim();
    if (q.length < 4) {
      setAviso('Escriba calle, sector y ciudad para ubicar su consultorio en el mapa.');
      return;
    }
    setBuscando(true);
    setAviso(null);
    setSugerencias([]);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=4&countrycodes=ec&addressdetails=1&q=${encodeURIComponent(q)}`;
      const res = await fetch(url, { headers: { 'Accept-Language': 'es' } });
      const data = await res.json();
      if (!Array.isArray(data) || !data.length) {
        setMostrarMapa(true);
        setAviso('No hubo coincidencias exactas en el directorio; verifique la ubicación en el mapa o agregue ciudad.');
      } else {
        setSugerencias(data);
        setMostrarMapa(true);
      }
    } catch {
      setMostrarMapa(true);
      setAviso('Mostrando vista previa del mapa para la dirección escrita.');
    } finally {
      setBuscando(false);
    }
  }

  async function resolverCoordenadas(lat, lon, avisoExtra = null) {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`;
      const res = await fetch(url, { headers: { 'Accept-Language': 'es' } });
      const data = await res.json();
      const direccionDetectada = data?.display_name
        ? data.display_name.split(',').slice(0, 4).join(', ').trim()
        : `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
      onChange(direccionDetectada);
      setMostrarMapa(true);
      setAviso(avisoExtra);
    } catch {
      onChange(`${lat.toFixed(6)}, ${lon.toFixed(6)}`);
      setMostrarMapa(true);
      setAviso(avisoExtra);
    }
  }

  async function respaldoPorRed() {
    try {
      const res = await fetch('https://ipwho.is/');
      const data = await res.json();
      if (data?.success && data.latitude && data.longitude) {
        const ciudad = [data.city, data.region].filter(Boolean).join(', ');
        await resolverCoordenadas(
          Number(data.latitude),
          Number(data.longitude),
          `Ubicación aproximada detectada por red (${ciudad || 'Ecuador'}). Complete la calle exacta y pulse «Ubicar en mapa».`
        );
        return true;
      }
    } catch {
      // Sin conexión al servicio de geolocalización por red.
    }
    return false;
  }

  function usarGps() {
    setGpsCargando(true);
    setAviso(null);
    setSugerencias([]);

    if (!navigator.geolocation) {
      respaldoPorRed()
        .then((ok) => {
          if (!ok) setAviso('Su navegador no soporta ubicación automática. Escriba calle, sector y ciudad.');
        })
        .finally(() => setGpsCargando(false));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        await resolverCoordenadas(coords.latitude, coords.longitude);
        setGpsCargando(false);
      },
      async (err) => {
        if (err.code === 1) {
          setAviso('El navegador bloqueó el permiso de ubicación. Habilítelo en el ícono junto a la URL o escriba la dirección.');
          setGpsCargando(false);
          return;
        }
        // En PC de escritorio Windows, POSITION_UNAVAILABLE o TIMEOUT es común sin GPS físico: usamos respaldo por red.
        const ok = await respaldoPorRed();
        if (!ok) {
          setAviso('No se pudo detectar la ubicación desde Windows. Escriba calle, sector y ciudad y pulse «Ubicar en mapa».');
        }
        setGpsCargando(false);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  }

  function elegirSugerencia(item) {
    const limpia = item.display_name.split(',').slice(0, 4).join(', ').trim();
    onChange(limpia);
    setSugerencias([]);
    setMostrarMapa(true);
    setAviso(null);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-oxford-900">
          Dirección precisa del consultorio <span className="text-stone-400 font-normal">(calle, referencia y ciudad)</span>
        </label>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={usarGps}
            disabled={gpsCargando}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#E5F4F0] hover:bg-clinical-100 text-[#0B2B26] font-bold text-[10px] transition disabled:opacity-60"
            title="Detectar ubicación actual con GPS"
          >
            {gpsCargando ? <Loader2 className="w-3 h-3 animate-spin" /> : <LocateFixed className="w-3 h-3 text-clinical-700" />}
            Mi GPS
          </button>
          <button
            type="button"
            onClick={buscarDireccion}
            disabled={buscando}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-[#0B2B26] font-bold text-[10px] transition disabled:opacity-60"
          >
            {buscando ? <Loader2 className="w-3 h-3 animate-spin" /> : <Search className="w-3 h-3" />}
            Ubicar en mapa
          </button>
        </div>
      </div>

      <input
        type="text"
        required
        placeholder="Ej. Av. República E7-12 y Diego de Almagro, Quito"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setSugerencias([]);
        }}
        className={inputClassName}
      />

      {error && <span className="text-[11px] text-coral-600 block">{error}</span>}
      {aviso && <span className="text-[11px] text-amber-700 block">{aviso}</span>}

      {sugerencias.length > 0 && (
        <ul className="rounded-xl border border-stone-200 bg-[#FBF8F1] divide-y divide-stone-200/80 overflow-hidden">
          {sugerencias.map((s) => (
            <li key={s.place_id}>
              <button
                type="button"
                onClick={() => elegirSugerencia(s)}
                className="w-full text-left px-3 py-2 text-[11px] text-[#0B2B26] hover:bg-[#E5F4F0] transition flex items-start gap-2"
              >
                <MapPin className="w-3.5 h-3.5 text-clinical-700 shrink-0 mt-0.5" />
                <span className="leading-snug">{s.display_name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {mostrarMapa && String(value || '').trim().length >= 4 && (
        <div className="rounded-xl overflow-hidden border border-stone-200 bg-stone-100">
          <iframe
            title="Vista previa del consultorio"
            src={urlMapaEmbebido(value)}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="w-full h-40 border-0"
          />
        </div>
      )}
    </div>
  );
}
