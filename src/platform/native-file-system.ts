import Neutralino from './neutralino.ts';

/** Normalize a Neutralino Windows drive root before joining child paths. */
export function normalizeNativeBasePath(path: string): string {
    if (/^[A-Za-z]:$/.test(path)) return `${path}\\`;
    return path;
}

const DIRECT_WRITE_LIMIT = 8 * 1024 * 1024;
const STREAM_WRITE_CHUNK_SIZE = 8 * 1024 * 1024;

/** Write a Blob with one IPC call for normal-sized files and bounded chunks for large files. */
export async function writeNativeBlob(destination: string, blob: Blob): Promise<void> {
    // Most RPG Maker resources are small. Reading the complete output once avoids
    // an IPC round trip for every 1 MiB slice while keeping large files bounded.
    if (blob.size <= DIRECT_WRITE_LIMIT) {
        await Neutralino.filesystem.writeBinaryFile(destination, await blob.arrayBuffer());
        return;
    }

    let firstChunk = true;
    for (let offset = 0; offset < blob.size; offset += STREAM_WRITE_CHUNK_SIZE) {
        const buffer = await blob.slice(offset, offset + STREAM_WRITE_CHUNK_SIZE).arrayBuffer();
        if (firstChunk) {
            await Neutralino.filesystem.writeBinaryFile(destination, buffer);
            firstChunk = false;
        } else {
            await Neutralino.filesystem.appendBinaryFile(destination, buffer);
        }
    }
    if (firstChunk) await Neutralino.filesystem.writeBinaryFile(destination, new ArrayBuffer(0));
}
