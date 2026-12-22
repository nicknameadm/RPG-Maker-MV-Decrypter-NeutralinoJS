import { createBatchConfig, type BatchConfigInput, type BatchOutputMode } from '../domain/batch-config.ts';

export interface BatchConfigControls {
    key: string;
    mode: BatchConfigInput['mode'];
    outputModes: ArrayLike<HTMLInputElement>;
    targetVersions: ArrayLike<HTMLInputElement>;
    verifyHeader: boolean;
}

/** Reads checked batch controls and creates the worker/output configuration. */
export function readBatchConfigFromControls(controls: BatchConfigControls) {
    let outputMode: BatchOutputMode = 'folder';
    for (const radio of Array.from(controls.outputModes)) {
        if (radio.checked && (radio.value === 'folder' || radio.value === 'zip')) outputMode = radio.value;
    }
    const targetVersion = Array.from(controls.targetVersions).find(radio => radio.checked)?.value ?? '';
    return createBatchConfig({
        key: controls.key,
        mode: controls.mode,
        outputMode,
        targetVersion,
        verifyHeader: controls.verifyHeader
    });
}
