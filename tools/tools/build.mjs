import { spawn } from 'node:child_process';
import { access, copyFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const application = path.join(root, 'app');
const legacyResources = path.join(root, 'resources');
const distribution = path.join(root, 'dist');
const bundledRuntimeDirectory = path.join(root, 'bin');

// app/ and dist/ are disposable build outputs. Start from an empty workspace
// so stale resources can never be included in a release.
await rm(application, { recursive: true, force: true });
await rm(legacyResources, { recursive: true, force: true });
await rm(distribution, { recursive: true, force: true });
await rm(path.join(bundledRuntimeDirectory, '.tmp'), { recursive: true, force: true });

function run(command, args, timeout = 120_000) {
    return new Promise((resolve, reject) => {
        const executable = process.platform === 'win32' && command === 'npm' ? 'cmd.exe' : command;
        const commandArgs = executable === 'cmd.exe' ? ['/d', '/s', '/c', 'npm ' + args.join(' ')] : args;
        const child = spawn(executable, commandArgs, { cwd: root, stdio: 'inherit', shell: false });
        const timer = setTimeout(() => {
            child.kill();
            reject(new Error(`${command} timed out after ${timeout}ms`));
        }, timeout);
        child.once('error', error => {
            clearTimeout(timer);
            reject(error);
        });
        child.once('exit', code => {
            clearTimeout(timer);
            if (code === 0) resolve();
            else reject(new Error(`${command} exited with code ${code}`));
        });
    });
}

await run('npm', ['run', 'build:web']);

const sourceRuntimeDirectory = path.resolve(root, '..', 'bin');
for (const name of [
    'neutralino-win_x64.exe',
    'neutralino-linux_x64',
    'neutralino-linux_arm64',
    'neutralino-linux_armhf',
    'neutralino-mac_x64',
    'neutralino-mac_arm64',
    'neutralino-mac_universal',
]) {
    try {
        await access(path.join(bundledRuntimeDirectory, name));
    } catch {
        await copyFile(path.join(sourceRuntimeDirectory, name), path.join(bundledRuntimeDirectory, name));
    }
}

await run('npm', ['run', 'build:release'], 180_000);

// Vite's app directory and the vendor copies created for the build are staging data.
await rm(application, { recursive: true, force: true });
await rm(path.join(root, 'public', 'vendor'), { recursive: true, force: true });
await rm(path.join(root, 'public', 'fonts', 'material-symbols-outlined.woff2'), { force: true });
await rm(path.join(bundledRuntimeDirectory, '.tmp'), { recursive: true, force: true });
console.log(`Standalone NeutralinoJS application built in ${distribution}`);
