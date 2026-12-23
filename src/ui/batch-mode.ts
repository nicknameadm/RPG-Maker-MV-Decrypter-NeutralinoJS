export type BatchMode = 'decrypt' | 'encrypt' | 'restore';

export interface BatchModeElements {
    decryptTab: { active: boolean };
    encryptTab: { active: boolean };
    restoreTab: { active: boolean };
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
        // Material tabs update the active property before its reflected HTML
        // attribute. Read the property during the synchronous change event.
        if (elements.decryptTab.active) return 'decrypt';
        if (elements.encryptTab.active) return 'encrypt';
        if (elements.restoreTab.active) return 'restore';
        return 'decrypt';
    }

    return { render, selected };
}
