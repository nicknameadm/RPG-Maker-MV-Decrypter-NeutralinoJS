export interface BatchEnvironmentOptions {
    native: boolean;
    protocol: string;
    browserFolderInput: HTMLElement;
    browserFileInput: HTMLElement;
    browserKeyInput: HTMLElement;
    onFileProtocol(): void;
}

/** Applies platform-specific input visibility and reports unsupported file-protocol use. */
export function configureBatchEnvironment(options: BatchEnvironmentOptions): void {
    if (options.native) {
        options.browserFolderInput.style.display = 'none';
        options.browserFileInput.style.display = 'none';
        options.browserKeyInput.style.display = 'none';
    }
    if (options.protocol === 'file:') options.onFileProtocol();
}
