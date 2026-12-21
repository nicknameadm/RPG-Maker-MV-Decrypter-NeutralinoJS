import { spawn } from 'node:child_process';
import { access, cp, mkdir, rm, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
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
const bundledRuntimeDirectory = path.join(root, 'bin');
const sourceRuntimeDirectory = path.resolve(root, '..', 'bin');
for (const name of ['neutralino-win_x64.exe', 'neutralino-linux_x64', 'neutralino-linux_arm64', 'neutralino-linux_armhf', 'neutralino-mac_x64', 'neutralino-mac_arm64', 'neutralino-mac_universal']) {
    try {
        await access(path.join(bundledRuntimeDirectory, name));
    } catch {
        await copyFile(path.join(sourceRuntimeDirectory, name), path.join(bundledRuntimeDirectory, name));
    }
}
const webBuildDirectory = path.join(root, '.build', 'web');
const resourceHtmlPath = path.join(webBuildDirectory, 'index.html');
let resourceHtml = await readFile(resourceHtmlPath, 'utf8');
resourceHtml = resourceHtml.replace('</body>', [
    '<script src="neutralino.js"></script>',
    '<script>Neutralino.init();</script>',
    '<script src="vendor/FileSaver.min.js"></script>',
    '<script src="vendor/jszip.min.js"></script>',
    '<script src="vendor/lz-string.min.js"></script>',
    '<script src="scripts/RPGFile.js"></script>',
    '<script src="scripts/ErrorException.js"></script>',
    '<script src="scripts/Decrypter.js"></script>',
    '<script src="scripts/ZIP.js"></script>',
    '<script src="scripts/i18n.js"></script>',
    '<script src="scripts/batch.js"></script>',
    '</body>'
].join('\n'));
await writeFile(resourceHtmlPath, resourceHtml);
const resources = path.join(root, 'resources');
await rm(resources, { recursive: true, force: true });
await mkdir(resources, { recursive: true });
await cp(webBuildDirectory, resources, { recursive: true });
await copyFile(path.join(root, 'neutralino.js'), path.join(resources, 'neutralino.js'));
for (const directory of ['scripts', 'fonts', 'img']) {
    try {
        await cp(path.join(root, directory), path.join(resources, directory), { recursive: true });
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
    }
}
const vendorDirectory = path.join(resources, 'vendor');
await mkdir(vendorDirectory, { recursive: true });
await copyFile(path.join(root, 'node_modules', 'file-saver', 'dist', 'FileSaver.min.js'), path.join(vendorDirectory, 'FileSaver.min.js'));
await copyFile(path.join(root, 'node_modules', 'jszip', 'dist', 'jszip.min.js'), path.join(vendorDirectory, 'jszip.min.js'));
await copyFile(path.join(root, 'node_modules', 'lz-string', 'libs', 'lz-string.min.js'), path.join(vendorDirectory, 'lz-string.min.js'));
await copyFile(path.join(root, 'favicon.png'), path.join(resources, 'favicon.png'));
await rm(path.join(root, 'dist'), { recursive: true, force: true });
await run('npm', ['run', 'build:release'], 180_000);
console.log(`Standalone NeutralinoJS application built in ${path.join(root, 'dist')}`);
