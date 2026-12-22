import type { NativeOutputFileSystem, NativeBlobWriter } from '../output/file-output.ts';
import type { StreamingZipFileSystem } from '../output/streaming-zip.ts';
import { normalizeNativeBasePath } from './native-file-system.ts';

export interface NativeOutputFileSystemServices extends NativeOutputFileSystem, StreamingZipFileSystem {
}

export interface NativeOutputPlatform {
    showFolderDialog(title: string): Promise<string | null>;
    showSaveDialog(title: string, options: {
        defaultPath: string;
        filters: Array<{ name: string; extensions: string[] }>;
    }): Promise<string | null>;
    filesystem: NativeOutputFileSystemServices;
}

export interface NativeOutputAdapter {
    chooseFolder(): Promise<string | null>;
    chooseZipDestination(): Promise<string | null>;
    fileSystem: NativeOutputFileSystemServices;
    writeBlob: NativeBlobWriter;
}

/** Keep Neutralino output dialogs and filesystem operations behind one platform boundary. */
export function createNativeOutputAdapter(
    platform: NativeOutputPlatform,
    writeBlob: NativeBlobWriter
): NativeOutputAdapter {
    return {
        chooseFolder: async () => {
            const path = await platform.showFolderDialog('Select output folder');
            return path ? normalizeNativeBasePath(path) : null;
        },
        chooseZipDestination: () => platform.showSaveDialog('Save ZIP archive', {
            defaultPath: 'batch_output.zip',
            filters: [{ name: 'ZIP archive', extensions: ['zip'] }]
        }),
        fileSystem: platform.filesystem,
        writeBlob
    };
}
