import { useState } from 'react';
import { Cabecera } from '../../components/Layout';
import Icono, { Logo } from '../../components/Icono';
import { configAgente } from '../../data/demoAdmin';

const PARAMETROS = [
  ['horasMinimasAntelacion', 1, 168, 'Antelación mínima', 'horas', 'Tiempo mínimo antes de la cita para permitir el cambio.'],
  ['opcionesPropuestas', 2, 3, 'Horarios propuestos', 'opciones', 'Cantidad de alternativas que ofrece el asistente.'],
  ['diasBusqueda', 1, 60, 'Ventana de búsqueda', 'días', 'Días hacia adelante en los que se busca disponibilidad.'],
];

// RF-012: configuración de parámetros del agente conversacional.
export default function AgenteIA() {
  const [form, setForm] = useState(configAgente);
  const [errores, setErrores] = useState({});
  const [guardado, setGuardado] = useState(false);

  function cambiar(e) {
    const { name, value, type, checked } = e.target;
    setForm({ ...form, [name]: type === 'checkbox' ? checked : value });
    setGuardado(false);
  }

  function guardar(e) {
    e.preventDefault();
    const nuevos = {};
    for (const [campo, min, max] of PARAMETROS) {
      const n = Number(form[campo]);
      if (!Number.isInteger(n) || n < min || n > max) nuevos[campo] = `Ingrese un valor entre ${min} y ${max}.`;
    }
    setErrores(nuevos);
    if (Object.keys(nuevos).length === 0) setGuardado(true);
  }

  const horarios = ['14:00', '15:30', '17:00'].slice(0, Number(form.opcionesPropuestas) === 2 ? 2 : 3);

  return (
    <>
      <Cabecera titulo="Asistente virtual" subtitulo="Reglas que aplica el asistente al re-agendar citas de los pacientes." />

      <div className="rejilla-panel ancho-izq">
        <form className="caja" onSubmit={guardar} noValidate>
          <div className="ajuste-fila">
            <div>
              <strong>Asistente habilitado</strong>
              <span>Los pacientes podrán re-agendar sus citas mediante el chat.</span>
            </div>
            <label className="interruptor">
              <input type="checkbox" name="activo" checked={form.activo} onChange={cambiar} />
              <span className="interruptor-pista" />
            </label>
          </div>

          {PARAMETROS.map(([campo, min, max, etiqueta, unidad, ayuda]) => (
            <div key={campo} className="ajuste-fila">
              <div>
                <strong>{etiqueta}</strong>
                <span>{ayuda}</span>
                {errores[campo] && <small className="error-campo">{errores[campo]}</small>}
              </div>
              <div className="entrada-unidad">
                <input
                  type="number"
                  name={campo}
                  min={min}
                  max={max}
                  value={form[campo]}
                  onChange={cambiar}
                  aria-label={etiqueta}
                  aria-invalid={Boolean(errores[campo])}
                />
                <span>{unidad}</span>
              </div>
            </div>
          ))}

          <label className="campo ajuste-bloque">
            <span>Mensaje de bienvenida</span>
            <textarea name="mensajeBienvenida" rows={3} value={form.mensajeBienvenida} onChange={cambiar} />
          </label>

          <div className="pie-formulario">
            {guardado ? (
              <span className="texto-ok">
                <Icono nombre="check" tamano={16} /> Cambios guardados
              </span>
            ) : (
              <span />
            )}
            <button className="boton-primario">Guardar cambios</button>
          </div>
        </form>

        <section className="caja">
          <div className="caja-cabecera">
            <h2>Vista previa</h2>
            <span className={`estado-linea ${form.activo ? 'en-linea' : ''}`}>{form.activo ? 'En línea' : 'Desactivado'}</span>
          </div>
          <div className="chat">
            <div className="chat-mensaje agente">
              <span className="chat-avatar">
                <Logo tamano={26} />
              </span>
              <p>{form.mensajeBienvenida}</p>
            </div>
            <div className="chat-mensaje paciente">
              <p>Quisiera mover mi cita del jueves para el viernes en la tarde.</p>
            </div>
            <div className="chat-mensaje agente">
              <span className="chat-avatar">
                <Logo tamano={26} />
              </span>
              <p>
                {form.activo
                  ? `Con gusto. Estos son los horarios disponibles el viernes: ${horarios.join(', ')}. ¿Cuál prefiere?`
                  : 'El asistente no está disponible. Puede re-agendar desde la sección «Mis citas».'}
              </p>
            </div>
          </div>
          <p className="nota">
            <Icono nombre="reloj" tamano={14} /> Se rechazarán cambios solicitados con menos de {form.horasMinimasAntelacion} h de
            antelación.
          </p>
        </section>
      </div>
    </>
  );
}
