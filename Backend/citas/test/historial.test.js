const test = require('node:test');
const assert = require('node:assert');
const { normalizarHistorial, textoDe, MAX_HISTORIAL } = require('../src/utils/historial');

test('convierte el historial del chat al formato de la Messages API', () => {
  const r = normalizarHistorial([{ rol: 'paciente', texto: 'Hola' }, { rol: 'asistente', texto: '¿Qué cita?' }], 'La del lunes');
  assert.deepStrictEqual(r, [
    { role: 'user', content: 'Hola' },
    { role: 'assistant', content: '¿Qué cita?' },
    { role: 'user', content: 'La del lunes' },
  ]);
});

test('la conversación siempre empieza con el paciente', () => {
  const r = normalizarHistorial([{ rol: 'asistente', texto: 'Bienvenido' }], 'Quiero mover mi cita');
  assert.deepStrictEqual(r, [{ role: 'user', content: 'Quiero mover mi cita' }]);
});

test('une mensajes seguidos del mismo emisor y descarta vacíos', () => {
  const r = normalizarHistorial([{ rol: 'paciente', texto: 'Hola' }, { rol: 'paciente', texto: '   ' }, null], 'otra vez');
  assert.deepStrictEqual(r, [{ role: 'user', content: 'Hola\notra vez' }]);
});

test('limita la longitud del historial y de cada mensaje', () => {
  const largo = Array.from({ length: MAX_HISTORIAL + 10 }, (_, i) => ({ rol: i % 2 ? 'asistente' : 'paciente', texto: `m${i}` }));
  const r = normalizarHistorial(largo, 'x'.repeat(5000));
  assert.ok(r.length <= MAX_HISTORIAL + 1);
  assert.strictEqual(r.at(-1).content.length, 2000);
});

test('extrae solo el texto de la respuesta del modelo', () => {
  const contenido = [{ type: 'thinking', thinking: '' }, { type: 'text', text: 'Primera' }, { type: 'tool_use', id: 't1' }, { type: 'text', text: 'Segunda ' }];
  assert.strictEqual(textoDe(contenido), 'Primera\nSegunda');
});
