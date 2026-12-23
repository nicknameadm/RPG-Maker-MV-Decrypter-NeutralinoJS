import Neutralino from './neutralino.ts';

/** Normalize a Neutralino Windows drive root before joining child paths. */
export function normalizeNativeBasePath(path: string): string {
    if (/^[A-Za-z]:$/.test(path)) return `${path}\\`;
    return path;
}

const DIRECT_WRITE_LIMIT = 1024 * 1024;
const STREAM_WRITE_CHUNK_SIZE = 1024 * 1024;

/** Write a Blob with one IPC call for normal-sized files and bounded chunks for large files. */
export async function writeNativeBlob(
    destination: string,
    blob: Blob,
    fileSystem: typeof Neutralino.filesystem = Neutralino.filesystem
): Promise<void> {
    // Keep each Neutralino IPC payload small to reduce transient copies in the
    // desktop runtime. Larger outputs are appended in bounded 1 MiB chunks.
    if (blob.size <= DIRECT_WRITE_LIMIT) {
        await fileSystem.writeBinaryFile(destination, await blob.arrayBuffer());
        return;
    }

    let firstChunk = true;
    for (let offset = 0; offset < blob.size; offset += STREAM_WRITE_CHUNK_SIZE) {
        const buffer = await blob.slice(offset, offset + STREAM_WRITE_CHUNK_SIZE).arrayBuffer();
        if (firstChunk) {
            await fileSystem.writeBinaryFile(destination, buffer);
            firstChunk = false;
        } else {
            await fileSystem.appendBinaryFile(destination, buffer);
        }
    }
    if (firstChunk) await fileSystem.writeBinaryFile(destination, new ArrayBuffer(0));
}
