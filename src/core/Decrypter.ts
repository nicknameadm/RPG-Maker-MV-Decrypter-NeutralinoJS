import LZString from 'lz-string';
import { ErrorException } from './ErrorException.ts';
import { RPGFile } from './RPGFile.ts';

type FileMode = 'restore' | 'encrypt' | 'decrypt';
type FileCallback = (file: RPGFile, error: unknown) => void;

/** RPG Maker MV fake-header and XOR encryption implementation. */
export class Decrypter {
    static readonly pngHeaderBytes = '89 50 4E 47 0D 0A 1A 0A 00 00 00 0D 49 48 44 52';
    static readonly defaultHeaderLen = 16;
    static readonly defaultSignature = '5250474d56000000';
    static readonly defaultVersion = '000301';
    static readonly defaultRemain = '0000000000';

    encryptCode: string | null;
    encryptionCodeArray: string[];
    ignoreFakeHeader = false;
    headerLen: number | null = null;
    signature: string | null = null;
    version: string | null = null;
    remain: string | null = null;
    pngHeaderLen: number | null = null;

    constructor(encryptionKey: string | null = null) {
        this.encryptCode = encryptionKey;
        this.encryptionCodeArray = this.splitEncryptionCode();
    }

    splitEncryptionCode(): string[] {
        return this.encryptCode ? this.encryptCode.split(/(.{2})/).filter(Boolean) : [];
    }

    getHeaderLen(): number {
        if (this.headerLen === null || typeof this.headerLen !== 'number') this.headerLen = Decrypter.defaultHeaderLen;
        return Math.floor(this.headerLen);
    }

    getSignature(): string { return this.signature ??= Decrypter.defaultSignature; }
    getVersion(): string { return this.version ??= Decrypter.defaultVersion; }
    getRemain(): string { return this.remain ??= Decrypter.defaultRemain; }

    buildFakeHeader(): Uint8Array {
        const result = new Uint8Array(this.getHeaderLen());
        const structure = this.getSignature() + this.getVersion() + this.getRemain();
        for (let index = 0; index < result.length; index++) {
            result[index] = Number.parseInt(structure.slice(index * 2, index * 2 + 2), 16);
        }
        return result;
    }

    verifyFakeHeader(fileHeader: Uint8Array): boolean {
        const fakeHeader = this.buildFakeHeader();
        for (let index = 0; index < this.getHeaderLen(); index++) {
            if (fileHeader[index] !== fakeHeader[index]) return false;
        }
        return true;
    }

    modifyFile(file: RPGFile, mode: FileMode, callback: FileCallback): void {
        const reader = new FileReader();
        reader.onload = () => {
            try {
                if (!(reader.result instanceof ArrayBuffer)) {
                    throw new ErrorException('File is empty or can\'t be read by your Browser...', 1);
                }
                if (mode === 'restore') file.content = this.restorePngHeader(reader.result);
                else if (mode === 'encrypt') file.content = this.encrypt(reader.result);
                else file.content = this.decrypt(reader.result);
                file.createBlobUrl(mode !== 'encrypt');
                callback(file, null);
            } catch (error) {
                callback(file, error);
            }
        };
        reader.readAsArrayBuffer(file.file);
    }

    restoreHeader(file: RPGFile, callback: FileCallback): void { this.modifyFile(file, 'restore', callback); }
    decryptFile(file: RPGFile, callback: FileCallback): void { this.modifyFile(file, 'decrypt', callback); }
    encryptFile(file: RPGFile, callback: FileCallback): void { this.modifyFile(file, 'encrypt', callback); }

    restorePngHeader(arrayBuffer: ArrayBuffer): ArrayBuffer {
        const header = Decrypter.getNormalPNGHeader(this.pngHeaderLen ?? this.getHeaderLen());
        const content = arrayBuffer.slice(header.length * 2);
        const result = new Uint8Array(content.byteLength + header.length);
        result.set(header);
        result.set(new Uint8Array(content), header.length);
        return result.buffer;
    }

    decrypt(arrayBuffer: ArrayBuffer): ArrayBuffer {
        if (!arrayBuffer) throw new ErrorException('File is empty or can\'t be read by your Browser...', 1);
        if (!this.ignoreFakeHeader) {
            const header = new Uint8Array(arrayBuffer, 0, this.getHeaderLen());
            if (!this.verifyFakeHeader(header)) {
                throw new ErrorException(
                    'Fake-Header don\'t matches the Template-Fake-Header. Make sure, that you use an Encrypted File. - If you do, turn off "Fake-Header"-Check and try again.',
                    2,
                );
            }
        }
        return this.xOrBytes(arrayBuffer.slice(this.getHeaderLen()));
    }

    encrypt(arrayBuffer: ArrayBuffer): ArrayBuffer {
        if (!arrayBuffer) throw new ErrorException('File is empty or can\'t be read by your Browser...', 1);
        const encrypted = this.xOrBytes(arrayBuffer);
        const result = new Uint8Array(encrypted.byteLength + this.getHeaderLen());
        result.set(this.buildFakeHeader());
        result.set(new Uint8Array(encrypted), this.getHeaderLen());
        if (!this.verifyFakeHeader(result)) {
            throw new ErrorException('Fake-Header don\'t matches the Template-Fake-Header... Please report this Bug', 3);
        }
        return result.buffer;
    }

    xOrBytes(arrayBuffer: ArrayBuffer): ArrayBuffer {
        const bytes = new Uint8Array(arrayBuffer);
        for (let index = 0; index < this.getHeaderLen(); index++) {
            bytes[index] ^= Number.parseInt(this.encryptionCodeArray[index], 16);
        }
        return bytes.buffer;
    }

    static getNormalPNGHeader(headerLen: number): Uint8Array {
        const bytes = Decrypter.pngHeaderBytes.split(' ');
        const result = new Uint8Array(Math.min(headerLen, bytes.length));
        for (let index = 0; index < result.length; index++) result[index] = Number.parseInt(bytes[index], 16);
        return result;
    }

    static detectEncryptionCode(file: RPGFile, headerLen: number, callback: (key: string | null) => void): void {
        const reader = new FileReader();
        reader.onload = () => {
            if (!(reader.result instanceof ArrayBuffer)) return callback(null);
            if (file.isEncryptedImg()) {
                const imageKey = Decrypter.getKeyFromPNG(headerLen, reader.result);
                if (imageKey !== null) return callback(imageKey);
            }
            const text = new TextDecoder().decode(new Uint8Array(reader.result));
            let key: string | null = null;
            try {
                key = (JSON.parse(`[${text}]`) as { encryptionKey?: string }[])[0]?.encryptionKey ?? null;
            } catch {
                try {
                    const uncompressed = LZString.decompressFromBase64(text);
                    key = (JSON.parse(`[${uncompressed}]`) as { encryptionKey?: string }[])[0]?.encryptionKey ?? null;
                } catch { /* Fall through to source search. */ }
            }
            callback(key ?? Decrypter.searchEncryptionCode(text, 'rpg_core', false));
        };
        reader.readAsArrayBuffer(file.file);
    }

    static getKeyFromPNG(headerLen: number, fileContent: ArrayBuffer): string | null {
        if (fileContent.byteLength < headerLen * 2) return null;
        const fileHeader = new Uint8Array(fileContent.slice(headerLen, headerLen * 2));
        const pngHeader = Decrypter.getNormalPNGHeader(headerLen);
        let key = '';
        for (let index = 0; index < headerLen; index++) key += Decrypter.byteToHex(pngHeader[index] ^ fileHeader[index]);
        return key;
    }

    static searchEncryptionCode(fileContent: string, searchParam: string, compressed: boolean): string | null {
        const content = compressed ? LZString.decompressFromBase64(fileContent) : fileContent;
        if (!content || searchParam !== 'rpg_core') return null;
        for (const line of content.split('\n')) {
            const match = line.trim().replace(/[\r\n\t]/g, '').match(/^(.*)this\._encryptionKey ?= ?"(.*)"(.*);(.*)?$/);
            if (match) return match[2];
        }
        return compressed ? null : Decrypter.searchEncryptionCode(content, searchParam, true);
    }

    static byteToHex(byte: number): string { return ('0' + (byte & 0xFF).toString(16)).slice(-2); }
}
