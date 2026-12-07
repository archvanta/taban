import { defineConfig } from 'vite';

// GitHub Pages serves the site from https://archvanta.github.io/taban/
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/taban/' : '/',
  build: {
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
  worker: { format: 'es' },
  server: { port: 5173 },
}));
