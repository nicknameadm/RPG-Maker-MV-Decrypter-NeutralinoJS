import { defineConfig } from 'vite';
import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const materialSymbolsFont = 'material-symbols/material-symbols-outlined.woff2';

function copyRuntimeVendors() {
  return {
    name: 'copy-runtime-vendors',
    async buildStart() {
      const fontsDirectory = path.join(root, 'public', 'fonts');
      await mkdir(fontsDirectory, { recursive: true });
      await Promise.all([
        copyFile(
          path.join(root, 'node_modules', materialSymbolsFont),
          path.join(fontsDirectory, 'material-symbols-outlined.woff2'),
        ),
      ]);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [copyRuntimeVendors()],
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
