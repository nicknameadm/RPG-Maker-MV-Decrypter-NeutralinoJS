import Neutralino from './neutralino.ts';

/** Normalize a Neutralino Windows drive root before joining child paths. */
export function normalizeNativeBasePath(path: string): string {
    if (/^[A-Za-z]:$/.test(path)) return `${path}\\`;
    return path;
}

/** Write a Blob in chunks so large desktop exports do not require one huge buffer. */
export async function writeNativeBlob(destination: string, blob: Blob): Promise<void> {
    const chunkSize = 1024 * 1024;
    let firstChunk = true;
    for (let offset = 0; offset < blob.size; offset += chunkSize) {
        const buffer = await blob.slice(offset, offset + chunkSize).arrayBuffer();
        if (firstChunk) {
            await Neutralino.filesystem.writeBinaryFile(destination, buffer);
            firstChunk = false;
        } else {
            await Neutralino.filesystem.appendBinaryFile(destination, buffer);
        }
    }
    if (firstChunk) await Neutralino.filesystem.writeBinaryFile(destination, new ArrayBuffer(0));
}
