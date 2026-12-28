import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const binaryDirectory = path.join(root, 'dist', 'RPG-Maker-MV-Decrypter-NeutralinoJS');
const platformBinary =
  process.platform === 'win32'
    ? 'win_x64'
    : process.platform === 'darwin'
      ? `mac_${process.arch === 'arm64' ? 'arm64' : 'x64'}`
      : `linux_${process.arch === 'arm64' ? 'arm64' : 'x64'}`;
const executableName = `RPG-Maker-MV-Decrypter-NeutralinoJS-${platformBinary}${process.platform === 'win32' ? '.exe' : ''}`;
const app = spawn(path.join(binaryDirectory, executableName), [], {
  cwd: binaryDirectory,
  stdio: 'inherit',
  windowsHide: false,
});
const timeout = setTimeout(
  () => {
    app.kill();
    console.error('Neutralino runtime exceeded the 24-hour process limit.');
  },
  24 * 60 * 60 * 1000
);
app.once('exit', (code) => {
  clearTimeout(timeout);
  process.exitCode = code ?? 1;
});
app.once('error', (error) => {
  clearTimeout(timeout);
  console.error(`Unable to start Neutralino runtime: ${error.message}`);
  process.exitCode = 1;
});
