export interface KeyDetectionInput {
    addEventListener(type: 'change', listener: (event: Event) => void): void;
    files: FileList | null;
}

export interface KeyDetectionEventOptions {
    input: KeyDetectionInput;
    onBrowserFile(file: File): void;
}

/** Binds browser key-file selection and forwards the first selected file. */
export function bindKeyDetectionEvents(options: KeyDetectionEventOptions): void {
    options.input.addEventListener('change', event => {
        const input = event.currentTarget as KeyDetectionInput | null;
        const file = input?.files?.[0];
        if (file) options.onBrowserFile(file);
    });
}
