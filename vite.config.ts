import { copyFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { defineConfig, transformWithOxc, type Plugin } from 'vite';

const root = process.cwd();
const themeInitSource = path.join(root, 'src', 'theme-init.ts');

// The theme must be applied synchronously in <head> before first paint, so compile
// the TypeScript source and inline it as a classic script instead of bundling a module.
function inlineThemeInit(): Plugin {
  return {
    name: 'inline-theme-init',
    async transformIndexHtml() {
      const source = await readFile(themeInitSource, 'utf8');
      const { code } = await transformWithOxc(source, themeInitSource, {
        lang: 'ts',
        target: 'es2022',
      });
      return [
        {
          tag: 'script',
          children: code,
          injectTo: 'head',
        },
      ];
    },
    handleHotUpdate({ file, server }) {
      if (file === themeInitSource) {
        server.ws.send({ type: 'full-reload' });
        return [];
      }
    },
  };
}

function copyNeutralinoIcon(): Plugin {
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
  plugins: [inlineThemeInit(), copyNeutralinoIcon()],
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
