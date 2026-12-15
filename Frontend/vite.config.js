import os from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
  // Caché fuera del proyecto: OneDrive bloquea la carpeta node_modules/.vite al sincronizarla (error EPERM).
  cacheDir: path.join(os.tmpdir(), 'citasmed-vite'),
});
