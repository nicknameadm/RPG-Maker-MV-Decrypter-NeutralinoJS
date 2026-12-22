import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: false,
    open: false,
  },
  build: {
    outDir: 'app',
    emptyOutDir: true,
    assetsDir: 'assets',
  },
});
