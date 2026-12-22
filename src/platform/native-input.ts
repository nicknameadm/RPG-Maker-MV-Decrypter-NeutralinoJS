import { isSupportedResource, SUPPORTED_RESOURCE_EXTENSIONS } from '../domain/resource-types.ts';
import type { NativeQueueFile } from '../domain/queue-model.ts';
import Neutralino from './neutralino.ts';

export interface NativeInputPlatform {
    showOpenDialog(title: string, options: { multiSelections: boolean; filters: Array<{ name: string; extensions: string[] }> }): Promise<string[] | null>;
    showFolderDialog(title: string): Promise<string | null>;
    readDirectory(path: string): Promise<Array<{ entry: string; type: string }>>;
}

const neutralinoInput: NativeInputPlatform = {
    showOpenDialog: (title, options) => Neutralino.os.showOpenDialog(title, options),
    showFolderDialog: title => Neutralino.os.showFolderDialog(title),
    readDirectory: async path => await Neutralino.filesystem.readDirectory(path) as Array<{ entry: string; type: string }>
};

/** Application-facing native input adapter; controllers need no Neutralino callbacks. */
export const nativeInput = {
    chooseFiles: () => chooseNativeFiles(neutralinoInput),
    chooseFolder: () => chooseNativeFolder(neutralinoInput),
    chooseKeyFile: () => chooseNativeKeyFile(neutralinoInput, path => Neutralino.filesystem.readBinaryFile(path)),
    readFile: (path: string) => Neutralino.filesystem.readBinaryFile(path)
};

export async function chooseNativeFiles(platform: NativeInputPlatform): Promise<NativeQueueFile[]> {
    const paths = await platform.showOpenDialog('Select files', {
        multiSelections: true,
        filters: [{ name: 'RPG Maker resources', extensions: [...SUPPORTED_RESOURCE_EXTENSIONS] }]
    });
    return (paths ?? []).filter(isSupportedResource).map(path => {
        const name = path.split(/[\\/]/).pop() ?? path;
        return { path, name, relativePath: name };
    });
}

export interface NativeFolderSelection {
    rootPath: string;
    rootName: string;
    files: NativeQueueFile[];
}

export async function chooseNativeFolder(platform: NativeInputPlatform): Promise<NativeFolderSelection | null> {
    const rootPath = await platform.showFolderDialog('Select a game folder');
    if (!rootPath) return null;
    const rootName = rootPath.split(/[\\/]/).filter(Boolean).pop() ?? rootPath;
    const files: NativeQueueFile[] = [];
    const visit = async (directory: string, relativePath: string): Promise<void> => {
        const entries = await platform.readDirectory(directory);
        for (const entry of entries) {
            const fullPath = `${directory}/${entry.entry}`;
            const childRelativePath = `${relativePath}/${entry.entry}`;
            if (entry.type === 'DIRECTORY') await visit(fullPath, childRelativePath);
            else if (isSupportedResource(entry.entry)) {
                files.push({ path: fullPath, name: entry.entry, relativePath: childRelativePath });
            }
        }
    };
    await visit(rootPath, rootName);
    return { rootPath, rootName, files };
}

export async function readNativeFileAsBrowserFile(
    path: string,
    readBinaryFile: (path: string) => Promise<ArrayBuffer>
): Promise<File> {
    return new File([await readBinaryFile(path)], path.split(/[\\/]/).pop() ?? path);
}

export async function chooseNativeKeyFile(
    platform: Pick<NativeInputPlatform, 'showOpenDialog'>,
    readBinaryFile: (path: string) => Promise<ArrayBuffer>
): Promise<File | null> {
    const paths = await platform.showOpenDialog('Select System.json or encrypted image', {
        multiSelections: false,
        filters: [{ name: 'Key detection files', extensions: ['json', 'rpgmvp', 'png_'] }]
    });
    const path = paths?.[0];
    return path ? readNativeFileAsBrowserFile(path, readBinaryFile) : null;
}
