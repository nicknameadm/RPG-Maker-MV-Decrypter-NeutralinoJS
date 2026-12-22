import type { RPGFile } from '../core/RPGFile.ts';

export interface KeyDetector {
    detectEncryptionCode(file: RPGFile, length: number, callback: (key: string | null | undefined) => void): void;
}

export interface KeyDetectionOptions {
    detector: KeyDetector;
    createFile(file: File): RPGFile;
    file: File;
    onKey(key: string): void;
    onMissing(): void;
}

/** Runs key detection and reports the result through UI-independent callbacks. */
export function detectKey(options: KeyDetectionOptions): void {
    options.detector.detectEncryptionCode(options.createFile(options.file), 16, key => {
        if (key) options.onKey(key);
        else options.onMissing();
    });
}
