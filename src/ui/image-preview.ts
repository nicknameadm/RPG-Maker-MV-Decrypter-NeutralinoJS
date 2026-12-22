export interface PreviewContainer {
    appendChild(node: HTMLElement): unknown;
}

export interface ImagePreviewOptions {
    root: PreviewContainer;
    lightbox: HTMLElement;
    lightboxImage: HTMLImageElement;
    createUrl?: (blob: Blob) => string;
}

/** Renders processed PNG cards and manages the shared preview lightbox. */
export class ImagePreview {
    private readonly createUrl: (blob: Blob) => string;
    private readonly options: ImagePreviewOptions;

    constructor(options: ImagePreviewOptions) {
        this.options = options;
        this.createUrl = options.createUrl ?? (blob => URL.createObjectURL(blob));
    }

    add(blob: Blob, name: string, relativePath: string): void {
        const pathParts = relativePath.split(/[\\/]/);
        pathParts.pop();
        const dirName = pathParts.length > 0 ? pathParts.join('/') : 'Root';
        let dirSection = document.getElementById(`dir-${dirName}`);
        if (!dirSection) {
            dirSection = document.createElement('div');
            dirSection.id = `dir-${dirName}`;
            dirSection.className = 'directory-group';
            const header = document.createElement('div');
            header.className = 'directory-header';
            header.textContent = dirName;
            const items = document.createElement('div');
            items.className = 'directory-items';
            dirSection.append(header, items);
            this.options.root.appendChild(dirSection);
        }

        const itemsContainer = dirSection.querySelector<HTMLElement>('.directory-items')!;
        const card = document.createElement('div');
        card.className = 'preview-card';
        const img = document.createElement('img');
        img.className = 'preview-image';
        const url = this.createUrl(blob);
        img.src = url;
        const info = document.createElement('div');
        info.className = 'preview-info';
        info.textContent = name;
        info.title = name;
        card.append(img, info);
        card.addEventListener('click', () => {
            this.options.lightboxImage.src = url;
            this.options.lightbox.classList.remove('hidden');
        });
        itemsContainer.appendChild(card);
    }
}
