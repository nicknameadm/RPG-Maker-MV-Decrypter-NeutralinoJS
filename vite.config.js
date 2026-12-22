import { defineConfig } from 'vite';
import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const vendorFiles = [
  ['file-saver/dist/FileSaver.min.js', 'FileSaver.min.js'],
  ['jszip/dist/jszip.min.js', 'jszip.min.js'],
  ['lz-string/libs/lz-string.min.js', 'lz-string.min.js'],
];
const materialSymbolsFont = 'material-symbols/material-symbols-outlined.woff2';

function copyRuntimeVendors() {
  return {
    name: 'copy-runtime-vendors',
    async buildStart() {
      const vendorDirectory = path.join(root, 'public', 'vendor');
      const fontsDirectory = path.join(root, 'public', 'fonts');
      await mkdir(vendorDirectory, { recursive: true });
      await mkdir(fontsDirectory, { recursive: true });
      await Promise.all([
        ...vendorFiles.map(([source, target]) => copyFile(
        path.join(root, 'node_modules', source),
        path.join(vendorDirectory, target),
        )),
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
