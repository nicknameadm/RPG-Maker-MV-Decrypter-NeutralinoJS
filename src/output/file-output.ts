import { getOutputPathParts } from './output-path.ts';

export interface OutputDirectoryHandle {
    getDirectoryHandle(name: string, options: { create: true }): Promise<OutputDirectoryHandle>;
    getFileHandle(name: string, options: { create: true }): Promise<{
        createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void> }>;
    }>;
}

export interface NativeOutputFileSystem {
    getJoinedPath(base: string, ...parts: string[]): Promise<string>;
    getStats(path: string): Promise<unknown>;
    createDirectory(path: string): Promise<unknown>;
}

export interface NativeBlobWriter {
    (destination: string, blob: Blob): Promise<void>;
}

/** Write an output file under a selected browser or Neutralino directory. */
export async function writeOutputFile(
    blob: Blob,
    relativePath: string,
    fileName: string,
    outputRoot: OutputDirectoryHandle | string,
    nativeFileSystem?: NativeOutputFileSystem,
    writeNative?: NativeBlobWriter
): Promise<void> {
    const parts = getOutputPathParts(relativePath, fileName);
    if (parts.length === 0) throw new Error('Invalid output file path.');

    if (typeof outputRoot === 'string') {
        if (!nativeFileSystem || !writeNative) throw new Error('Native output services are required.');
        const destination = await nativeFileSystem.getJoinedPath(outputRoot, ...parts);
        let parent = outputRoot;
        for (const part of parts.slice(0, -1)) {
            parent = await nativeFileSystem.getJoinedPath(parent, part);
            try {
                await nativeFileSystem.getStats(parent);
            } catch {
                try {
                    await nativeFileSystem.createDirectory(parent);
                } catch {
                    // Another queued file may have created this directory concurrently.
                    await nativeFileSystem.getStats(parent);
                }
            }
        }
        await writeNative(destination, blob);
        return;
    }

    let current = outputRoot;
    for (const part of parts.slice(0, -1)) {
        current = await current.getDirectoryHandle(part, { create: true });
    }
    const fileHandle = await current.getFileHandle(parts.at(-1)!, { create: true });
    const writable = await fileHandle.createWritable();
    try {
        await writable.write(blob);
    } finally {
        await writable.close();
    }
}
