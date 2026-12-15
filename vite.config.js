import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 4000,
  },
  optimizeDeps: {
    include: ['@neslinesli93/qpdf-wasm'],  },
  worker: { format: 'es' },
});
