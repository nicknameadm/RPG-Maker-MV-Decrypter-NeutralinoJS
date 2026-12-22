/** File wrapper used by the RPG Maker encryption and decryption core. */
export class RPGFile {
    static readonly typeMV = 1;
    static readonly typeMZ = 2;
    static rpgMakerMz = false;

    readonly file: File;
    readonly fullName: string;
    name: string;
    extension: string;
    blob: Blob | null = null;
    fileUrl: string | null;
    content: ArrayBuffer | null = null;
    rpgMakerMz = false;

    constructor(file: File, blobUrl: string | null | undefined = null) {
        this.file = file;
        this.fullName = file.name;
        this.name = file.name;
        this.extension = '';
        this.fileUrl = blobUrl;
        this.splitFileName();
    }

    splitFileName(): void {
        const pointPos = this.fullName.lastIndexOf('.');
        if (pointPos < 1 || pointPos + 1 === this.fullName.length) {
            this.name = this.fullName;
            return;
        }
        this.extension = this.fullName.substring(pointPos + 1);
        this.name = this.fullName.substring(0, pointPos);
    }

    isEncryptedImg(): boolean {
        const extension = this.extension.toLowerCase();
        return extension === 'rpgmvp' || extension === 'png_';
    }

    convertExtension(toNormal: boolean): void {
        const extension = this.extension.toLowerCase();
        if (toNormal) {
            if (extension === 'rpgmvp' || extension === 'png_') this.extension = 'png';
            if (extension === 'rpgmvm' || extension === 'm4a_') this.extension = 'm4a';
            if (extension === 'rpgmvo' || extension === 'ogg_') this.extension = 'ogg';
            return;
        }
        if (extension === 'png') this.extension = this.rpgMakerMz ? 'png_' : 'rpgmvp';
        if (extension === 'm4a') this.extension = this.rpgMakerMz ? 'm4a_' : 'rpgmvm';
        if (extension === 'ogg') this.extension = this.rpgMakerMz ? 'ogg_' : 'rpgmvo';
    }

    createBlobUrl(toNormal: boolean): void {
        this.blob = new Blob([this.content ?? new ArrayBuffer(0)], { type: this.getMimeType(toNormal) });
        this.fileUrl = URL.createObjectURL(this.blob);
    }

    getMimeType(toNormal = false): string {
        if (!toNormal) return '';
        switch (this.extension.toLowerCase()) {
            case 'png':
            case 'rpgmvp':
            case 'png_':
                return 'image/png';
            case 'm4a':
            case 'rpgmvm':
            case 'm4a_':
                return 'audio/m4a';
            case 'ogg':
            case 'rpgmvo':
            case 'ogg_':
                return 'audio/ogg';
            default:
                return '';
        }
    }
}
