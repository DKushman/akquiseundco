import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // Entwicklung der Oberfläche: API und Vorschau an den CMS-Server weiterreichen
  server: { port: 5175, proxy: { '/api': 'http://127.0.0.1:4300', '/__preview': 'http://127.0.0.1:4300' } },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 800 },
});
