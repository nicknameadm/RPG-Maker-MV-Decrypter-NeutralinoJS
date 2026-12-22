import { writeNativeZipAtomically, type NativeZipFileSystem, type StreamableZip } from './native-zip-export.ts';

export interface SaveBatchZipOptions {
    chooseDestination(): Promise<string | null>;
    zip: StreamableZip;
    fileSystem: NativeZipFileSystem;
    onProgress(percent: number): void;
    onCancelled(): void;
    onSaved(): void;
    onError(error: unknown): void;
    onCleanupError?(error: unknown): void;
}

/** Coordinates destination selection and atomic ZIP writing without UI dependencies. */
export async function saveBatchZip(options: SaveBatchZipOptions): Promise<'saved' | 'cancelled' | 'failed'> {
    try {
        const destination = await options.chooseDestination();
        if (!destination) {
            options.onCancelled();
            return 'cancelled';
        }
        await writeNativeZipAtomically(options.zip, options.fileSystem, destination, {
            onProgress: options.onProgress,
            onCleanupError: options.onCleanupError
        });
        options.onSaved();
        return 'saved';
    } catch (error) {
        options.onError(error);
        return 'failed';
    }
}
