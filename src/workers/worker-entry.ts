/**
 * Worker for Batch Processing
 */

import { RPGFile } from '../core/RPGFile.ts';
import { Decrypter } from '../core/Decrypter.ts';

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

self.onmessage = function (event: MessageEvent<WorkerRequest>): void {
    const data = event.data;
    const nativeFile = data.file instanceof File ? null : data.file;
    const file: File = nativeFile
        ? new File([nativeFile.buffer ?? new ArrayBuffer(0)], nativeFile.name)
        : data.file as File;
    // The transferred input is only needed to construct the File. Remove the
    // reference before processing so it cannot coexist with the output Blob.
    if (nativeFile) nativeFile.buffer = undefined;
    const mode = data.mode;
    const key = data.key;
    const header = data.header;

    const rpgFile = new RPGFile(file);
    rpgFile.rpgMakerMz = data.isMz;

    const decrypter = new Decrypter(key);
    if (header) {
        decrypter.ignoreFakeHeader = header.ignoreFake;
        decrypter.headerLen = header.len;
        decrypter.signature = header.signature;
        decrypter.version = header.version;
        decrypter.remain = header.remain;
    }

    const sendResult = (blob: Blob): void => {
        rpgFile.convertExtension(mode !== 'encrypt');

        self.postMessage({
            status: 'success',
            blob,
            fileName: rpgFile.name + '.' + rpgFile.extension,
            originalName: file.name,
            relativePath: data.relativePath
        });
    };

    const outputType = rpgFile.getMimeType(mode !== 'encrypt');
    void decrypter.processBlob(file, mode, outputType).then(blob => {
        sendResult(blob);
    }).catch(err => {
        const message = err instanceof Error ? err.toString() : String(err);
        self.postMessage({ status: 'error', error: message, fileName: file.name, relativePath: data.relativePath });
    });
};
