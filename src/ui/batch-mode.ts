export type BatchMode = 'decrypt' | 'encrypt' | 'restore';

export interface BatchModeElements {
    decryptTab: { hasAttribute(name: string): boolean };
    encryptTab: { hasAttribute(name: string): boolean };
    restoreTab: { hasAttribute(name: string): boolean };
    decryptCode: { classList: Pick<DOMTokenList, 'add' | 'remove'> };
    helpKey: { classList: Pick<DOMTokenList, 'add' | 'remove'> };
    encryptOptions: { classList: Pick<DOMTokenList, 'add' | 'remove'> };
}

/** Reads the selected mode and applies the matching mode-specific controls. */
export function createBatchModeController(elements: BatchModeElements) {
    function render(mode: BatchMode): void {
        const showKey = mode !== 'restore';
        if (showKey) {
            elements.decryptCode.classList.remove('hidden');
            elements.helpKey.classList.remove('hidden');
        } else {
            elements.decryptCode.classList.add('hidden');
            elements.helpKey.classList.add('hidden');
        }
        if (mode === 'encrypt') elements.encryptOptions.classList.remove('hidden');
        else elements.encryptOptions.classList.add('hidden');
    }

    function selected(): BatchMode {
        if (elements.decryptTab.hasAttribute('active')) return 'decrypt';
        if (elements.encryptTab.hasAttribute('active')) return 'encrypt';
        if (elements.restoreTab.hasAttribute('active')) return 'restore';
        return 'decrypt';
    }

    return { render, selected };
}
