/**
 * Worker for Batch Processing
 */

import { RPGFile } from '../core/RPGFile';
import { Decrypter } from '../core/Decrypter';

interface DecrypterInstance {
    ignoreFakeHeader: boolean;
    headerLen: number;
    signature: string;
    version: string;
    remain: string;
    decryptFile(file: RPGFile, callback: (file: RPGFile, error: unknown) => void): void;
    encryptFile(file: RPGFile, callback: (file: RPGFile, error: unknown) => void): void;
    restoreHeader(file: RPGFile, callback: (file: RPGFile, error: unknown) => void): void;
}

const DecrypterConstructor = Decrypter as unknown as new (encryptionKey: string) => DecrypterInstance;

interface WorkerFileData {
    buffer?: ArrayBuffer;
    name: string;
}

interface HeaderOptions {
    len: number;
    signature: string;
    version: string;
    remain: string;
    ignoreFake: boolean;
}

interface WorkerRequest {
    file: WorkerFileData | File;
    mode: 'decrypt' | 'encrypt' | 'restore';
    key: string;
    header?: HeaderOptions;
    isMz: boolean;
    relativePath?: string;
}

// Override createBlobUrl to avoid window.URL usage and just keep the content
RPGFile.prototype.createBlobUrl = function (toNormal) {
    // Create the Blob to be sent back to the main thread
    this.blob = new Blob([this.content ?? new ArrayBuffer(0)], { type: this.getMimeType(toNormal) });
};

self.onmessage = function (event: MessageEvent<WorkerRequest>): void {
    const data = event.data;
    const file = 'buffer' in data.file && data.file.buffer
        ? new File([data.file.buffer], data.file.name)
        : data.file as File;
    const mode = data.mode;
    const key = data.key;
    const header = data.header;

    const rpgFile = new RPGFile(file, null);
    rpgFile.rpgMakerMz = data.isMz;

    const decrypter = new DecrypterConstructor(key);
    if (header) {
        decrypter.ignoreFakeHeader = header.ignoreFake;
        decrypter.headerLen = header.len;
        decrypter.signature = header.signature;
        decrypter.version = header.version;
        decrypter.remain = header.remain;
    }

    const callback = (rpgFile: RPGFile, err: unknown): void => {
        if (err) {
            const message = err instanceof Error ? err.toString() : String(err);
            self.postMessage({ status: 'error', error: message, fileName: file.name, relativePath: data.relativePath });
        } else {
            // Rename file extension
            if (mode === 'decrypt' || mode === 'restore') {
                rpgFile.convertExtension(true);
            } else if (mode === 'encrypt') {
                rpgFile.convertExtension(false);
            }

            // Send back the processed blob and the original file name/path info
            self.postMessage({
                status: 'success',
                blob: rpgFile.blob,
                fileName: rpgFile.name + '.' + rpgFile.extension,
                originalName: file.name,
                relativePath: data.relativePath
            });
        }
    };

    try {
        console.log("working");
        if (mode === 'decrypt') {
            decrypter.decryptFile(rpgFile, callback);
        } else if (mode === 'encrypt') {
            decrypter.encryptFile(rpgFile, callback);
        } else if (mode === 'restore') {
            console.log("process" + rpgFile);
            decrypter.restoreHeader(rpgFile, callback);
        } else {
            self.postMessage({ status: 'error', error: 'Unknown mode: ' + mode, fileName: file.name });
        }
    } catch (err) {
        const message = err instanceof Error ? err.toString() : String(err);
        self.postMessage({ status: 'error', error: message, fileName: file.name, relativePath: data.relativePath });
    }
};
