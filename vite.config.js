import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { defineConfig } from 'vite';

const root = process.cwd();

function copyNeutralinoIcon() {
  return {
    name: 'copy-neutralino-icon',
    async closeBundle() {
      const assetsDirectory = path.join(root, 'app', 'assets');
      await mkdir(assetsDirectory, { recursive: true });
      await copyFile(
        path.join(root, 'src', 'assets', 'favicon.png'),
        path.join(assetsDirectory, 'favicon.png')
      );
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [copyNeutralinoIcon()],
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
