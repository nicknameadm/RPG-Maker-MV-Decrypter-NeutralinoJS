import { Zip, ZipPassThrough } from 'fflate';

export interface StreamingZipFileSystem {
    writeBinaryFile(path: string, data: ArrayBuffer): Promise<unknown>;
    appendBinaryFile(path: string, data: ArrayBuffer): Promise<unknown>;
    move(source: string, destination: string): Promise<unknown>;
    remove(path: string): Promise<unknown>;
}

export interface StreamingZipBatch {
    addFile(path: string, blob: Blob): Promise<void>;
    finish(): Promise<Blob | null>;
    abort(): Promise<void>;
}

interface ZipSink {
    write(chunk: Uint8Array): Promise<void>;
    finish(): Promise<Blob | null>;
    abort(): Promise<void>;
}

class MemoryZipSink implements ZipSink {
    private readonly chunks: Uint8Array[] = [];
    private aborted = false;

    async write(chunk: Uint8Array): Promise<void> {
        if (this.aborted) throw new Error('ZIP output has been aborted.');
        this.chunks.push(chunk);
    }

    async finish(): Promise<Blob> {
        const parts: BlobPart[] = this.chunks.map(chunk => chunk.buffer.slice(
            chunk.byteOffset,
            chunk.byteOffset + chunk.byteLength
        ) as ArrayBuffer);
        const blob = new Blob(parts, { type: 'application/zip' });
        // The Blob owns the final ZIP bytes. Drop the individual compressed
        // chunks immediately so they do not coexist with the download Blob.
        this.chunks.length = 0;
        return blob;
    }

    async abort(): Promise<void> {
        if (this.aborted) return;
        this.aborted = true;
        this.chunks.length = 0;
    }
}

class NativeZipSink implements ZipSink {
    // Keep the native process buffer small. Larger batches reduce IPC calls,
    // but temporarily duplicate compressed data while the merged chunk is
    // handed to Neutralino.
    private static readonly flushSize = 1 * 1024 * 1024;
    private readonly partialPath: string;
    private initialized = false;
    private finished = false;
    private started = false;
    private aborted = false;
    private readonly pendingChunks: Uint8Array[] = [];
    private pendingBytes = 0;

    private readonly fileSystem: StreamingZipFileSystem;
    private readonly destination: string;

    constructor(fileSystem: StreamingZipFileSystem, destination: string) {
        this.fileSystem = fileSystem;
        this.destination = destination;
        this.partialPath = `${destination}.incomplete`;
    }

    async write(chunk: Uint8Array): Promise<void> {
        if (this.finished) throw new Error('ZIP output is already finished.');
        if (this.aborted) throw new Error('ZIP output has been aborted.');
        this.started = true;
        if (chunk.byteLength === 0) return;
        this.pendingChunks.push(chunk);
        this.pendingBytes += chunk.byteLength;
        if (this.pendingBytes < NativeZipSink.flushSize) return;
        await this.flushPending();
    }

    private async flushPending(): Promise<void> {
        if (this.pendingBytes === 0) return;
        const merged = new Uint8Array(this.pendingBytes);
        let offset = 0;
        for (const chunk of this.pendingChunks) {
            merged.set(chunk, offset);
            offset += chunk.byteLength;
        }
        this.pendingChunks.length = 0;
        this.pendingBytes = 0;
        const buffer = merged.buffer;
        if (this.initialized) {
            await this.fileSystem.appendBinaryFile(this.partialPath, buffer);
        } else {
            await this.fileSystem.writeBinaryFile(this.partialPath, buffer);
            this.initialized = true;
        }
    }

    async finish(): Promise<null> {
        if (this.finished) return null;
        if (this.aborted) throw new Error('ZIP output has been aborted.');
        await this.flushPending();
        if (!this.initialized) {
            await this.fileSystem.writeBinaryFile(this.partialPath, new ArrayBuffer(0));
            this.initialized = true;
        }
        await this.fileSystem.move(this.partialPath, this.destination);
        this.finished = true;
        return null;
    }

    async abort(): Promise<void> {
        if (this.aborted || !this.started || this.finished) return;
        this.aborted = true;
        try {
            await this.fileSystem.remove(this.partialPath);
        } finally {
            this.initialized = false;
            this.pendingChunks.length = 0;
            this.pendingBytes = 0;
        }
    }
}

/** 创建逐文件写入的 ZIP。原生端把压缩块直接写入临时文件，浏览器端只保留压缩块。 */
export function createStreamingZipBatch(sink: ZipSink): StreamingZipBatch {
    let writeChain = Promise.resolve();
    let addChain = Promise.resolve();
    let streamError: unknown = null;
    let ended = false;
    let aborted = false;

    const queueChunk = (chunk: Uint8Array): void => {
        writeChain = writeChain.then(async () => {
            if (streamError) return;
            try {
                await sink.write(chunk);
            } catch (error) {
                streamError ??= error;
            }
        });
    };

    const zip = new Zip((error, chunk) => {
        if (error) {
            streamError ??= error;
            return;
        }
        if (chunk) queueChunk(chunk);
    });

    const flush = async (): Promise<void> => {
        await writeChain;
        if (streamError) throw streamError;
    };

    return {
        addFile(path, blob): Promise<void> {
            const operation = addChain.then(async () => {
                if (ended) throw new Error('ZIP output is already finished.');
                const entry = new ZipPassThrough(path);
                zip.add(entry);
                await flush();

                const chunkSize = 1024 * 1024;
                if (blob.size === 0) {
                    entry.push(new Uint8Array(0), true);
                    await flush();
                    return;
                }
                for (let offset = 0; offset < blob.size; offset += chunkSize) {
                    const end = Math.min(offset + chunkSize, blob.size);
                    const chunk = new Uint8Array(await blob.slice(offset, end).arrayBuffer());
                    entry.push(chunk, end === blob.size);
                    await flush();
                }
            });
            addChain = operation;
            return operation;
        },

        async finish(): Promise<Blob | null> {
            if (ended) throw new Error('ZIP output is already finished.');
            ended = true;
            try {
                await addChain;
                zip.end();
                await flush();
                return await sink.finish();
            } catch (error) {
                try {
                    zip.terminate();
                    await sink.abort();
                } catch {
                    // Preserve the original processing or write error.
                }
                throw error;
            }
        },

        async abort(): Promise<void> {
            if (aborted) return;
            aborted = true;
            ended = true;
            zip.terminate();
            await sink.abort();
        }
    };
}

export function createMemoryZipBatch(): StreamingZipBatch {
    return createStreamingZipBatch(new MemoryZipSink());
}

export function createNativeZipBatch(
    fileSystem: StreamingZipFileSystem,
    destination: string
): StreamingZipBatch {
    return createStreamingZipBatch(new NativeZipSink(fileSystem, destination));
}
