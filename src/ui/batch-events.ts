export interface BatchEventElements {
    tabs: HTMLElement;
    dropZone: HTMLElement;
    folderInput: HTMLInputElement;
    fileInput: HTMLInputElement;
    selectFolderBtn: HTMLElement;
    selectFilesBtn: HTMLElement;
    startBtn: HTMLElement;
    detectKeyBtn: HTMLElement;
    themeToggle: HTMLElement;
    langToggle: HTMLElement;
    clearQueueBtn: HTMLElement;
    lightbox: HTMLElement;
    closeLightbox: HTMLElement;
    closeHelpBtn: HTMLElement;
    helpDialog: HTMLElement & { close(): void; show(): void };
    helpContent: HTMLElement;
}

export interface BatchEventOptions {
    elements: BatchEventElements;
    native: boolean;
    onModeChange(event: Event): void;
    onFileSelect(event: Event): void;
    onNativeFolder(): void;
    onNativeFiles(): void;
    onNativeKey(): void;
    onDetectKey(): void;
    onStart(): void;
    onTheme(): void;
    onLanguage(): void;
    onClearQueue(): void;
    onNativeDrop(dataTransfer: DataTransfer | null): void;
    translate(key: string): string;
}

/** Installs the batch page's DOM event wiring while keeping actions injected. */
export function bindBatchEvents(options: BatchEventOptions): void {
    const { elements: ui } = options;
    if (options.native) {
        ui.selectFolderBtn.addEventListener('click', options.onNativeFolder);
        ui.selectFilesBtn.addEventListener('click', options.onNativeFiles);
        ui.detectKeyBtn.addEventListener('click', options.onNativeKey);
    } else {
        ui.folderInput.addEventListener('change', options.onFileSelect);
        ui.fileInput.addEventListener('change', options.onFileSelect);
        ui.selectFolderBtn.addEventListener('click', () => ui.folderInput.click());
        ui.selectFilesBtn.addEventListener('click', () => ui.fileInput.click());
        ui.detectKeyBtn.addEventListener('click', options.onDetectKey);
    }
    ui.tabs.addEventListener('change', options.onModeChange);
    ui.startBtn.addEventListener('click', options.onStart);
    ui.themeToggle.addEventListener('click', options.onTheme);
    ui.langToggle.addEventListener('click', options.onLanguage);
    ui.clearQueueBtn.addEventListener('click', options.onClearQueue);
    ui.closeLightbox.addEventListener('click', () => ui.lightbox.classList.add('hidden'));
    ui.lightbox.addEventListener('click', event => {
        if (event.target === ui.lightbox) ui.lightbox.classList.add('hidden');
    });
    ui.closeHelpBtn.addEventListener('click', () => ui.helpDialog.close());
    document.querySelectorAll<HTMLElement>('.help-btn').forEach(button => {
        button.addEventListener('click', event => {
            const key = (event.currentTarget as HTMLElement).getAttribute('data-help') ?? '';
            ui.helpContent.textContent = options.translate(key);
            ui.helpDialog.show();
        });
    });
    document.addEventListener('dragover', event => {
        event.preventDefault();
        event.stopPropagation();
        ui.dropZone.classList.add('drag-over');
    }, true);
    document.addEventListener('drop', event => {
        event.preventDefault();
        event.stopPropagation();
        ui.dropZone.classList.remove('drag-over');
        if (options.native) options.onNativeDrop(event.dataTransfer);
        else options.onFileSelect(event);
    }, true);
    ui.dropZone.addEventListener('dragover', event => {
        event.preventDefault();
        event.stopPropagation();
    });
    ui.dropZone.addEventListener('dragleave', () => ui.dropZone.classList.remove('drag-over'));
    ui.dropZone.addEventListener('drop', event => {
        event.preventDefault();
        event.stopPropagation();
    });
}
