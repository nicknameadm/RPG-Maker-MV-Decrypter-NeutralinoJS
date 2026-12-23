import { queue, type QueueFile } from '../domain/queue-model.ts';
import * as i18n from '../ui/i18n.ts';
import { RPGFile } from '../core/RPGFile.ts';
import { Decrypter } from '../core/Decrypter.ts';
import Neutralino from '../platform/neutralino.ts';
import { writeNativeBlob } from '../platform/native-file-system.ts';
import { collectNativeDrop } from '../input/native-drop.ts';
import type { BatchRunner, BatchWorkerOutput } from '../workers/batch-runner.ts';
import { orchestrateBatch } from '../workers/batch-orchestrator.ts';
import { writeOutputFile, type OutputDirectoryHandle } from '../output/file-output.ts';
import { AppearanceController } from '../ui/appearance.ts';
import { renderQueueList } from '../ui/queue-list.ts';
import type { BatchOutputMode } from '../domain/batch-config.ts';
import { saveBatchZip as saveBatchZipOperation } from '../output/save-batch-zip.ts';
import { bindBatchEvents } from '../ui/batch-events.ts';
import { BatchRunState } from '../domain/batch-run-state.ts';
import { nativeInput } from '../platform/native-input.ts';
import { createNativeOutputAdapter } from '../platform/native-output.ts';
import { createQueueController } from '../ui/queue-controller.ts';
import { completeBatch } from '../workers/batch-completion.ts';
import { createBatchModeController } from '../ui/batch-mode.ts';
import { detectKey as runKeyDetection } from '../ui/key-detection.ts';
import { collectBrowserSelection } from '../input/browser-selection.ts';
import { queueNativeDrop } from '../input/native-drop-queue.ts';
import { createQueueActions } from '../ui/queue-actions.ts';
import { readBatchConfigFromControls } from '../ui/batch-config-controls.ts';
import { bindKeyDetectionEvents } from '../ui/key-detection-events.ts';
import { configureBatchEnvironment } from '../ui/batch-environment.ts';
import { processWorkerOutput } from '../workers/worker-output-handler.ts';
import { applyBatchOrchestrationResult } from '../workers/batch-orchestration-result.ts';
import { prepareBatchPreflight } from '../workers/batch-preflight.ts';
import { createMemoryZipBatch, createNativeZipBatch, type StreamingZipBatch } from '../output/streaming-zip.ts';


/**
 * Batch Processing Logic (M3 UI Version)
 */

type ProcessMode = 'decrypt' | 'encrypt' | 'restore';

var processingFiles: QueueFile[] = [];
var outputHandle: OutputDirectoryHandle | string | null = null;
const nativeOutput = createNativeOutputAdapter({
    showFolderDialog: title => Neutralino.os.showFolderDialog(title),
    showSaveDialog: (title, options) => Neutralino.os.showSaveDialog(title, options),
    filesystem: Neutralino.filesystem
}, writeNativeBlob);
const runState = new BatchRunState();
var batchRunner: BatchRunner<QueueFile> | null = null;
// Keep completed output blobs bounded in memory. More workers improve latency for
// small files, while unbounded hardware concurrency multiplies large-file buffers.
const maxWorkers = Math.max(1, Math.min(4, navigator.hardwareConcurrency || 4));
var zipBatch: StreamingZipBatch | null = null;
var currentMode: ProcessMode = 'decrypt'; // 可选模式：decrypt、encrypt、restore
var outputMode: BatchOutputMode = 'folder'; // 可选模式：folder、zip
var appearance: AppearanceController;
var queueView: ReturnType<typeof createQueueController>;
var queueActions: ReturnType<typeof createQueueActions>;
var modeController: ReturnType<typeof createBatchModeController>;

interface BatchUI {
    tabs: HTMLElement;
    dropZone: HTMLElement;
    folderInput: HTMLInputElement;
    fileInput: HTMLInputElement;
    selectFolderBtn: HTMLElement;
    selectFilesBtn: HTMLElement;
    startBtn: HTMLElement & { disabled: boolean };
    progressBar: HTMLElement & { value: number };
    statusText: HTMLElement;
    fileCount: HTMLElement;
    folderQueue: HTMLElement;
    clearQueueBtn: HTMLElement;
    logPre: HTMLElement;
    decryptCode: HTMLElement & { value: string };
    detectKeyBtn: HTMLElement;
    encryptOptions: HTMLElement;
    verifyHeader: HTMLElement & { checked: boolean };
    themeToggle: HTMLElement;
    themeLabel: HTMLElement;
    langToggle: HTMLElement;
    helpDialog: HTMLElement & { close(): void; show(): void };
    helpContent: HTMLElement;
    closeHelpBtn: HTMLElement;
    helpKey: HTMLElement;
}

// 界面元素
var ui: BatchUI;

function requiredElement<T extends HTMLElement>(id: string, type: { new(...args: never[]): T }): T {
    const element = document.getElementById(id);
    if (!(element instanceof type)) throw new Error(`Required UI element #${id} is missing or has the wrong type.`);
    return element;
}

function initBatch() {
    // 绑定界面元素
    ui = {
        tabs: requiredElement('modeTabs', HTMLElement),
        dropZone: requiredElement('dropZone', HTMLElement),
        folderInput: requiredElement('folderInput', HTMLInputElement),
        fileInput: requiredElement('fileInput', HTMLInputElement),
        selectFolderBtn: requiredElement('selectFolderBtn', HTMLElement),
        selectFilesBtn: requiredElement('selectFilesBtn', HTMLElement),
        startBtn: requiredElement('startBatchBtn', HTMLElement) as BatchUI['startBtn'],
        progressBar: requiredElement('progressBar', HTMLElement) as BatchUI['progressBar'],
        statusText: requiredElement('statusText', HTMLElement),
        fileCount: requiredElement('fileCount', HTMLElement),
        folderQueue: requiredElement('folderQueue', HTMLElement),
        clearQueueBtn: requiredElement('clearQueueBtn', HTMLElement),
        logPre: requiredElement('batchLog', HTMLElement),
        decryptCode: requiredElement('decryptCode', HTMLElement) as BatchUI['decryptCode'],
        detectKeyBtn: requiredElement('detectKeyBtn', HTMLElement),
        encryptOptions: requiredElement('encryptOptions', HTMLElement),
        verifyHeader: requiredElement('verifyHeader', HTMLElement) as BatchUI['verifyHeader'],
        themeToggle: requiredElement('themeToggle', HTMLElement),
        themeLabel: requiredElement('themeLabel', HTMLElement),
        langToggle: requiredElement('langToggle', HTMLElement),
        helpDialog: requiredElement('helpDialog', HTMLElement) as BatchUI['helpDialog'],
        helpContent: requiredElement('helpContent', HTMLElement),
        closeHelpBtn: requiredElement('closeHelpBtn', HTMLElement),
        helpKey: requiredElement('helpKey', HTMLElement)
    };

    appearance = new AppearanceController({
        body: document.body,
        controls: { toggle: ui.themeToggle, label: ui.themeLabel },
        translate: i18n.t,
        storage: localStorage,
        matchMedia: query => window.matchMedia(query)
    });
    queueView = createQueueController({
        folders: () => queue.folderQueue,
        directFiles: () => queue.directFiles,
        render: (folders, directFiles) => renderQueueList(ui.folderQueue, folders, directFiles, {
            singleFiles: i18n.t('queue.singleFiles'), remove: i18n.t('queue.remove')
        }, removeFolder, removeDirectFiles),
        setCount: count => { ui.fileCount.textContent = `${count} files selected`; },
        log,
        resetProgress: () => { ui.progressBar.value = 0; runState.reset(); },
    });
    queueActions = createQueueActions({
        queue,
        isProcessing: () => runState.snapshot.processing,
        refresh: updateSelectedFiles
    });
    modeController = createBatchModeController({
        decryptTab: requiredElement('tab-decrypt', HTMLElement) as HTMLElement & { active: boolean },
        encryptTab: requiredElement('tab-encrypt', HTMLElement) as HTMLElement & { active: boolean },
        restoreTab: requiredElement('tab-restore', HTMLElement) as HTMLElement & { active: boolean },
        decryptCode: ui.decryptCode,
        helpKey: ui.helpKey,
        encryptOptions: ui.encryptOptions
    });

    const isNative = Boolean(window.Neutralino);
    configureBatchEnvironment({
        native: isNative,
        protocol: window.location.protocol,
        browserFolderInput: ui.folderInput,
        browserFileInput: ui.fileInput,
        browserKeyInput: requiredElement('systemFileDetect', HTMLInputElement),
        onFileProtocol: () => log(i18n.t('warn.fileProtocol'))
    });
    bindBatchEvents({
        elements: ui,
        native: isNative,
        onModeChange: handleModeChange,
        onFileSelect: handleFileSelect,
        onNativeFolder: selectNativeFolder,
        onNativeFiles: selectNativeFiles,
        onNativeKey: detectNativeKey,
        onDetectKey: () => requiredElement('systemFileDetect', HTMLInputElement).click(),
        onStart: startBatch,
        onTheme: toggleTheme,
        onLanguage: toggleLang,
        onClearQueue: clearQueue,
        onNativeDrop: dataTransfer => { void loadDroppedNativeFiles(dataTransfer); },
        translate: i18n.t
    });

    updateUIForMode();
    initializeTheme();

    // 初始化多语言界面
    i18n.setLanguage(i18n.currentLang());
}

async function loadDroppedNativeFiles(dataTransfer: DataTransfer | null) {
    if (!dataTransfer) return;
    try {
        const { directoryGroups, droppedFiles } = await collectNativeDrop(dataTransfer);

        const result = queueNativeDrop({ directoryGroups, droppedFiles }, {
            addFolder: addFolderFiles,
            addDirectFiles: files => { queueActions.addDirectFiles(files); }
        });
        if (result.addedFolderCount > 0 || result.addedDirectFileCount > 0) updateSelectedFiles();
        if (result.hasUnsupportedPaths) {
            log('This desktop runtime does not expose dropped paths. Use the file or folder picker instead.');
        }
    } catch (error) {
        log(`Unable to read dropped folder: ${error instanceof Error ? error.message : String(error)}`);
    }
}

async function selectNativeFiles(): Promise<void> {
    const files = await nativeInput.chooseFiles();
    if (files.length) {
        queueActions.addDirectFiles(files);
    }
}

async function selectNativeFolder(): Promise<void> {
    try {
        const selection = await nativeInput.chooseFolder();
        if (selection) addFolderFiles(selection.files, selection.rootName, selection.rootPath);
    } catch (error) {
        log(`Unable to read selected folder: ${error instanceof Error ? error.message : String(error)}`);
    }
}

function addFolderFiles(files: QueueFile[], name: string, displayName = name): void {
    if (!files.length) return;
    queueActions.addFolder(files, name, displayName);
}

function removeFolder(id: string): void {
    queueActions.removeFolder(id);
}

function removeDirectFiles(): void {
    queueActions.clearDirectFiles();
}

function clearQueue(): void {
    queueActions.clear();
}

function updateSelectedFiles(): void {
    queueView.refresh(queue.batchFiles.length);
}

function renderFolderQueue(): void {
    queueView.render();
}

async function detectNativeKey(): Promise<void> {
    const file = await nativeInput.chooseKeyFile();
    if (!file) return;
    detectSelectedKey(file);
}

function detectSelectedKey(file: File): void {
    const isSystemJson = file.name.toLowerCase() === 'system.json';
    runKeyDetection({
        file,
        detector: Decrypter,
        createFile: selected => new RPGFile(selected),
        onKey: key => {
            ui.decryptCode.value = key;
            log(`Key detected: ${key}`);
            if (!isSystemJson) alert(`Key found: ${key}`);
        },
        onMissing: () => alert('Key not found in file.')
    });
}

bindKeyDetectionEvents({
    input: requiredElement('systemFileDetect', HTMLInputElement),
    onBrowserFile: detectSelectedKey
});

function handleModeChange(_e: Event): void {
    currentMode = modeController.selected();
    updateUIForMode();
}

function updateUIForMode(): void {
    modeController.render(currentMode);
}

function toggleTheme(): void {
    appearance.toggle();
}

function initializeTheme(): void {
    appearance.initialize();
}

function updateThemeControl(): void {
    appearance.render();
}

function toggleLang(): void {
    const newLang = i18n.currentLang() === 'en' ? 'zh' : 'en';
    i18n.setLanguage(newLang);
    updateThemeControl();
    renderFolderQueue();
}

function handleFileSelect(e: Event): void {
    const selection = collectBrowserSelection(e, ui.folderInput);
    if (!selection) return;
    selection.folders.forEach(group => addFolderFiles(group.files, group.name));
    if (selection.directFiles.length > 0) {
        queueActions.addDirectFiles(selection.directFiles);
    }
}

function log(msg: string): void {
    ui.logPre.textContent = msg + '\n' + ui.logPre.textContent.substring(0, 1000);
    console.log(msg);
}

async function startBatch(): Promise<void> {
    const preflight = await prepareBatchPreflight({
        processing: runState.snapshot.processing,
        files: queue.batchFiles,
        reportNoFiles: () => alert(i18n.t('msg.noFiles'))
    });
    if (preflight.status !== 'ready') return;
    processingFiles = preflight.files;
    const key = ui.decryptCode.value;

    if (currentMode !== 'restore' && !key) {
        alert(i18n.t('msg.enterKey'));
        return;
    }

    // 获取输出模式
    const runConfig = readBatchConfigFromControls({
        key,
        mode: currentMode,
        outputModes: document.getElementsByName('outputMode') as NodeListOf<HTMLInputElement>,
        targetVersions: document.getElementsByName('targetVer') as NodeListOf<HTMLInputElement>,
        verifyHeader: ui.verifyHeader.checked
    });
    outputMode = runConfig.outputMode;

    runState.begin(processingFiles.length);
    ui.startBtn.disabled = true;
    ui.statusText.textContent = i18n.t('status.processing');

    outputHandle = null;
    zipBatch = null;
    const browserFolderUnavailable = !window.Neutralino && !('showDirectoryPicker' in window);
    const outputWorkerCount = outputMode === 'zip' || browserFolderUnavailable
        ? Math.min(2, maxWorkers)
        : maxWorkers;
    const orchestration = await orchestrateBatch({
        files: processingFiles,
        mode: outputMode,
        isNative: Boolean(window.Neutralino),
        supportsBrowserFolder: 'showDirectoryPicker' in window,
        chooseNativeFolder: () => nativeOutput.chooseFolder(),
        chooseBrowserFolder: async () => await (window as unknown as { showDirectoryPicker(): Promise<OutputDirectoryHandle> }).showDirectoryPicker(),
        chooseNativeZip: () => nativeOutput.chooseZipDestination(),
        config: runConfig.worker,
         // ZIP entries are written in order by one stream. Two workers retain
         // enough overlap for processing while avoiding several completed
         // output Blobs waiting behind the same ZIP write chain.
         workerCount: outputWorkerCount,
        createWorker: () => new Worker(new URL('../workers/worker-entry.ts', import.meta.url), { type: 'module' }),
        prepareFile: async file => {
            if (file instanceof File || !file.path) return { file };
            const buffer = await nativeInput.readFile(file.path);
            const prepared = { ...file, buffer };
            return { file: prepared, transfer: [buffer] };
        },
        onResult: handleWorkerOutput,
        onWorkerError: error => log(`${i18n.t('msg.workerError')}: ${error.message}`),
        onFinished: finishBatch,
        onTargetReady: target => {
            outputMode = target.mode;
            if (target.mode === 'zip') {
                const nativeDestination = target.status === 'ready' && typeof target.handle === 'string'
                    ? target.handle
                    : null;
                zipBatch = nativeDestination
                    ? createNativeZipBatch(nativeOutput.fileSystem, nativeDestination)
                    : createMemoryZipBatch();
            }
        }
    });
    const started = applyBatchOrchestrationResult(orchestration, {
        cancelledMessage: i18n.t('msg.cancelled'),
        workerUnavailableMessage: 'Could not create workers. Check console.',
        fallbackMessage: 'File System Access API not supported. Falling back to ZIP.',
        cancelRun: () => runState.cancel(),
        setStartDisabled: disabled => { ui.startBtn.disabled = disabled; },
        showAlert: message => alert(message),
        log,
         applyTarget: (mode, handle) => { outputMode = mode; outputHandle = handle; },
         startZip: () => {}
     });
    if (started && orchestration.status === 'started') {
        batchRunner = orchestration.runner;
    } else {
        const abandonedZip = zipBatch as StreamingZipBatch | null;
        zipBatch = null;
        if (abandonedZip) await abandonedZip.abort();
    }
}

async function handleWorkerOutput(data: BatchWorkerOutput): Promise<void> {
    await processWorkerOutput(data, runState, {
        outputMode,
        hasOutputDirectory: Boolean(outputHandle),
        writeFile: saveFileToDisk,
        addZipFile: (path, blob) => {
            if (!zipBatch) throw new Error('ZIP output is not initialized.');
            return zipBatch.addFile(path, blob);
        },
    }, {
        progress: value => { ui.progressBar.value = value; },
        status: value => { ui.statusText.textContent = value; },
        log,
        processingLabel: () => i18n.t('status.processing'),
        saveErrorLabel: () => i18n.t('msg.saveError')
    });
}

async function saveFileToDisk(blob: Blob, relativePath: string, fileName: string): Promise<void> {
    if (!outputHandle) throw new Error('No output directory was selected.');
    await writeOutputFile(
        blob,
        relativePath,
        fileName,
        outputHandle,
        nativeOutput.fileSystem,
        nativeOutput.writeBlob
    );
}

function finishBatch(): void {
    runState.finish(Boolean(zipBatch));
    const { failed } = runState.snapshot;
    const runner = batchRunner;
    batchRunner = null;
    // The queue remains available for another run, while this per-run copy no
    // longer needs to retain file descriptors or native path objects.
    processingFiles = [];
    if (zipBatch) ui.progressBar.style.display = 'block';
    completeBatch({
        hasZip: Boolean(zipBatch), failed, doneLabel: i18n.t('status.done'), runner,
        setStartDisabled: disabled => { ui.startBtn.disabled = disabled; },
        setStatus: status => { ui.statusText.textContent = status; },
        log,
        saveZip: saveBatchZip
    });
}

async function saveBatchZip(): Promise<void> {
    try {
        ui.progressBar.value = 0;
        ui.statusText.textContent = 'Generating and writing ZIP: 0%';
        if (!zipBatch) throw new Error('ZIP output is not initialized.');
        await saveBatchZipOperation({
            zip: zipBatch,
            saveBrowserZip: blob => downloadZip(blob),
            onProgress(percent) {
                ui.progressBar.value = percent / 100;
                ui.statusText.textContent = `Generating and writing ZIP: ${Math.floor(percent)}%`;
            },
            onSaved: () => {
                ui.progressBar.value = 1;
                ui.statusText.textContent = i18n.t('status.done');
                log(i18n.t('msg.zipDownloaded'));
            },
            onError: error => {
                ui.statusText.textContent = 'ZIP save failed.';
                ui.progressBar.value = 0;
                log(`${i18n.t('msg.saveError')}: ${error instanceof Error ? error.message : String(error)}`);
            }
        });
    } catch (error) {
        ui.statusText.textContent = 'ZIP save failed.';
        ui.progressBar.value = 0;
        log(`${i18n.t('msg.saveError')}: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
        zipBatch = null;
        runState.cancel();
        ui.startBtn.disabled = false;
    }
}

function downloadZip(blob: Blob): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'batch_output.zip';
    link.click();
    URL.revokeObjectURL(url);
}

window.addEventListener('load', initBatch);
