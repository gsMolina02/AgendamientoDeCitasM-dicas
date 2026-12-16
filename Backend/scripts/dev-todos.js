// Arranca los 3 microservicios y el gateway en local (sin Docker): npm run dev:todos
// Cada línea de salida lleva el nombre del proceso. Ctrl+C detiene todo.
const { spawn } = require('child_process');
const path = require('path');

const raiz = path.resolve(__dirname, '..');
const PROCESOS = [
  { nombre: 'usuarios', archivo: 'usuarios/src/server.js' },
  { nombre: 'citas', archivo: 'citas/src/server.js' },
  { nombre: 'notificaciones', archivo: 'notificaciones/src/server.js' },
  { nombre: 'gateway', archivo: 'gateway/src/server.js' },
];
const ancho = Math.max(...PROCESOS.map((p) => p.nombre.length));
const vigilar = process.argv.includes('--watch');

const hijos = PROCESOS.map(({ nombre, archivo }) => {
  const args = vigilar ? ['--watch', archivo] : [archivo];
  const hijo = spawn(process.execPath, args, { cwd: raiz, env: process.env });
  const prefijo = `${nombre.padEnd(ancho)} |`;
  const escribir = (salida) => (datos) =>
    String(datos)
      .split(/\r?\n/)
      .filter(Boolean)
      .forEach((linea) => salida.write(`${prefijo} ${linea}\n`));
  hijo.stdout.on('data', escribir(process.stdout));
  hijo.stderr.on('data', escribir(process.stderr));
  hijo.on('exit', (codigo) => console.log(`${prefijo} terminó (código ${codigo})`));
  return hijo;
});

function detener() {
  hijos.forEach((h) => h.kill());
  process.exit(0);
}
process.on('SIGINT', detener);
process.on('SIGTERM', detener);
