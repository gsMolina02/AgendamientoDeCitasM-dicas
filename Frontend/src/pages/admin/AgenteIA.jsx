import { useState } from 'react';
import { configAgente } from '../../data/demoAdmin';

const RANGOS = {
  horasMinimasAntelacion: [1, 168, 'Horas mínimas de antelación'],
  opcionesPropuestas: [2, 3, 'Opciones de horario a proponer'],
  diasBusqueda: [1, 60, 'Días hacia adelante para buscar disponibilidad'],
};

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
    for (const [campo, [min, max]] of Object.entries(RANGOS)) {
      const n = Number(form[campo]);
      if (!Number.isInteger(n) || n < min || n > max) nuevos[campo] = `Debe ser un número entero entre ${min} y ${max}`;
    }
    setErrores(nuevos);
    if (Object.keys(nuevos).length === 0) setGuardado(true);
  }

  return (
    <>
      <div className="encabezado">
        <div>
          <h1>Agente de IA</h1>
          <p className="ayuda">Reglas con las que el asistente re-agenda citas de los pacientes</p>
        </div>
      </div>

      <div className="dos-columnas">
        <form className="caja" onSubmit={guardar} noValidate>
          <label className="check interruptor">
            <input type="checkbox" name="activo" checked={form.activo} onChange={cambiar} />
            Agente habilitado para los pacientes
          </label>

          {Object.entries(RANGOS).map(([campo, [min, max, etiqueta]]) => (
            <label key={campo} className="campo">
              <span>{etiqueta}</span>
              <input
                type="number"
                name={campo}
                min={min}
                max={max}
                value={form[campo]}
                onChange={cambiar}
                aria-invalid={Boolean(errores[campo])}
              />
              {errores[campo] && <small className="error-campo">{errores[campo]}</small>}
            </label>
          ))}

          <label className="campo">
            <span>Mensaje de bienvenida</span>
            <textarea name="mensajeBienvenida" rows={3} value={form.mensajeBienvenida} onChange={cambiar} />
          </label>

          {guardado && <p className="alerta ok">Parámetros guardados. El agente usará las nuevas reglas.</p>}
          <button>Guardar parámetros</button>
        </form>

        <section className="caja">
          <h2>Vista previa</h2>
          <div className="chat">
            <div className="burbuja agente">{form.mensajeBienvenida}</div>
            <div className="burbuja paciente">Quiero mover mi cita del jueves para el viernes en la tarde</div>
            <div className="burbuja agente">
              {form.activo
                ? `Claro. Tengo ${form.opcionesPropuestas} horarios disponibles el viernes: 14:00, 15:30${
                    Number(form.opcionesPropuestas) >= 3 ? ' y 17:00' : ''
                  }. ¿Cuál prefieres?`
                : 'El asistente está deshabilitado. Use el agendamiento estándar.'}
            </div>
          </div>
          <p className="ayuda">
            Las solicitudes con menos de {form.horasMinimasAntelacion} h de antelación serán rechazadas por el agente.
          </p>
        </section>
      </div>
    </>
  );
}
