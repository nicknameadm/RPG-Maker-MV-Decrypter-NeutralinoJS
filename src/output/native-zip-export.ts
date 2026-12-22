export interface ZipChunkStream {
    on(event: 'data', callback: (chunk: Uint8Array, metadata?: { percent?: number }) => void): this;
    on(event: 'error', callback: (error: unknown) => void): this;
    on(event: 'end', callback: () => void): this;
    pause(): void;
    resume(): void;
}

export interface NativeZipFileSystem {
    writeBinaryFile(path: string, data: ArrayBuffer): Promise<unknown>;
    appendBinaryFile(path: string, data: ArrayBuffer): Promise<unknown>;
    move(source: string, destination: string): Promise<unknown>;
    remove(path: string): Promise<unknown>;
}

export interface StreamableZip {
    generateInternalStream(options: { type: 'uint8array'; streamFiles: true }): ZipChunkStream;
}

export interface NativeZipProgress {
    onProgress(percent: number): void;
    onCleanupError?(error: unknown): void;
}

/** Stream a ZIP into a temporary file and publish it only after all writes complete. */
export async function writeNativeZipAtomically(
    zip: StreamableZip,
    fileSystem: NativeZipFileSystem,
    destination: string,
    progress: NativeZipProgress
): Promise<void> {
    const partialDestination = `${destination}.incomplete`;
    try {
        await fileSystem.writeBinaryFile(partialDestination, new ArrayBuffer(0));
        const stream = zip.generateInternalStream({ type: 'uint8array', streamFiles: true });
        await new Promise<void>((resolve, reject) => {
            let streamEnded = false;
            let pendingWrites = 0;
            let settled = false;
            const fail = (error: unknown): void => {
                if (settled) return;
                settled = true;
                reject(error);
            };
            const complete = (): void => {
                if (streamEnded && pendingWrites === 0 && !settled) {
                    settled = true;
                    resolve();
                }
            };

            stream.on('data', (chunk, metadata) => {
                stream.pause();
                pendingWrites++;
                const chunkBuffer = chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength) as ArrayBuffer;
                void fileSystem.appendBinaryFile(partialDestination, chunkBuffer).then(() => {
                    pendingWrites--;
                    progress.onProgress(metadata?.percent ?? 0);
                    stream.resume();
                    complete();
                }, fail);
            });
            stream.on('error', fail);
            stream.on('end', () => {
                streamEnded = true;
                complete();
            });
            stream.resume();
        });
        await fileSystem.move(partialDestination, destination);
    } catch (error) {
        try {
            await fileSystem.remove(partialDestination);
        } catch (cleanupError) {
            progress.onCleanupError?.(cleanupError);
        }
        throw error;
    }
}
