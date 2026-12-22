import test from 'node:test';
import assert from 'node:assert/strict';

import { isSupportedResource, SUPPORTED_RESOURCE_EXTENSIONS } from '../src/domain/resource-types.ts';
import { QueueModel } from '../src/domain/queue-model.ts';
import { groupBrowserFolders } from '../src/input/file-groups.ts';
import { RPGFile } from '../src/core/RPGFile.ts';
import { Decrypter } from '../src/core/Decrypter.ts';
import { getOutputPathParts, getZipEntryPath } from '../src/output/output-path.ts';
import { collectNativeDrop } from '../src/input/native-drop.ts';
import { queueNativeDrop } from '../src/input/native-drop-queue.ts';
import { createQueueActions } from '../src/ui/queue-actions.ts';
import { readBatchConfigFromControls } from '../src/ui/batch-config-controls.ts';
import { bindKeyDetectionEvents } from '../src/ui/key-detection-events.ts';
import { configureBatchEnvironment } from '../src/ui/batch-environment.ts';
import { processWorkerOutput } from '../src/workers/worker-output-handler.ts';
import { applyBatchOrchestrationResult } from '../src/workers/batch-orchestration-result.ts';
import { prepareBatchPreflight } from '../src/workers/batch-preflight.ts';
import { dispatchWorkerTasks } from '../src/workers/worker-pool.ts';
import { writeNativeZipAtomically } from '../src/output/native-zip-export.ts';
import { writeOutputFile } from '../src/output/file-output.ts';
import { AppearanceController } from '../src/ui/appearance.ts';
import { ImagePreview } from '../src/ui/image-preview.ts';
import { renderQueueList } from '../src/ui/queue-list.ts';
import { createBatchConfig } from '../src/domain/batch-config.ts';
import { BatchRunner } from '../src/workers/batch-runner.ts';
import { handleWorkerResult } from '../src/output/worker-result.ts';
import { startBatchWorkers } from '../src/workers/batch-startup.ts';
import { chooseOutputTarget } from '../src/output/output-target.ts';
import { prepareBatchFiles } from '../src/input/prepare-batch-files.ts';
import { orchestrateBatch } from '../src/workers/batch-orchestrator.ts';
import { saveBatchZip } from '../src/output/save-batch-zip.ts';
import { bindBatchEvents } from '../src/ui/batch-events.ts';
import { BatchRunState } from '../src/domain/batch-run-state.ts';
import { chooseNativeFiles, chooseNativeFolder, chooseNativeKeyFile } from '../src/platform/native-input.ts';
import { createNativeOutputAdapter } from '../src/platform/native-output.ts';
import { createQueueController } from '../src/ui/queue-controller.ts';
import { completeBatch } from '../src/workers/batch-completion.ts';
import { createBatchModeController } from '../src/ui/batch-mode.ts';
import { detectKey } from '../src/ui/key-detection.ts';
import { collectBrowserSelection } from '../src/input/browser-selection.ts';

test('native input adapter preserves multiple selections and nested folder paths', async () => {
    const dirs = {
        'C:/Game': [{ entry: 'img', type: 'DIRECTORY' }, { entry: 'System.json', type: 'FILE' }],
        'C:/Game/img': [{ entry: 'Actor1.rpgmvp', type: 'FILE' }, { entry: 'notes.txt', type: 'FILE' }]
    };
    const platform = {
        async showOpenDialog() { return ['C:/Game/a.rpgmvp', 'C:/Game/b.ogg', 'C:/Game/readme.txt']; },
        async showFolderDialog() { return 'C:/Game'; },
        async readDirectory(path) { return dirs[path] ?? []; }
    };
    assert.deepEqual((await chooseNativeFiles(platform)).map(file => file.name), ['a.rpgmvp', 'b.ogg']);
    const folder = await chooseNativeFolder(platform);
    assert.equal(folder.rootName, 'Game');
    assert.deepEqual(folder.files.map(file => file.relativePath), ['Game/img/Actor1.rpgmvp']);
    const keyFile = await chooseNativeKeyFile(platform, async () => new Uint8Array([1, 2]).buffer);
    assert.equal(keyFile.name, 'a.rpgmvp');
    const cancelled = await chooseNativeKeyFile({ showOpenDialog: async () => null }, async () => assert.fail('cancelled picker must not read'));
    assert.equal(cancelled, null);
});

test('native output adapter owns folder and ZIP dialogs and forwards filesystem services', async () => {
    const calls = [];
    const filesystem = { writeBinaryFile() {}, appendBinaryFile() {}, move() {}, remove() {}, getJoinedPath() {}, getStats() {}, createDirectory() {} };
    const writer = async () => {};
    const adapter = createNativeOutputAdapter({
        async showFolderDialog(title) { calls.push(['folder', title]); return 'C:'; },
        async showSaveDialog(title, options) { calls.push(['save', title, options]); return 'C:/Out/result.zip'; },
        filesystem
    }, writer);
    assert.equal(await adapter.chooseFolder(), 'C:\\');
    assert.equal(await adapter.chooseZipDestination(), 'C:/Out/result.zip');
    assert.equal(adapter.fileSystem, filesystem);
    assert.equal(adapter.writeBlob, writer);
    assert.deepEqual(calls.map(call => call.slice(0, 2)), [
        ['folder', 'Select output folder'], ['save', 'Save ZIP archive']
    ]);
    assert.deepEqual(calls[1][2], { defaultPath: 'batch_output.zip', filters: [{ name: 'ZIP archive', extensions: ['zip'] }] });
});

test('queue controller refreshes count, list, progress, preview and log from queue state', () => {
    const folder = { id: 'f1', name: 'Game', displayName: 'Game', files: [{ name: 'a.rpgmvp' }] };
    const direct = [{ name: 'b.ogg' }];
    const events = [];
    const view = createQueueController({
        folders: () => [folder], directFiles: () => direct,
        render: (folders, files) => events.push(['render', folders.length, files.length]),
        setCount: count => events.push(['count', count]),
        log: message => events.push(['log', message]),
        resetProgress: () => events.push(['progress-reset']),
        clearPreview: () => events.push(['preview-clear'])
    });
    view.refresh(2);
    assert.deepEqual(events, [
        ['count', 2], ['render', 1, 1], ['log', 'Selected 2 valid files.'],
        ['progress-reset'], ['preview-clear']
    ]);
});

test('batch completion terminates workers and routes ZIP and non-ZIP completion', () => {
    const events = [];
    const runner = { terminate: () => events.push('terminate') };
    completeBatch({
        hasZip: false, failed: 2, doneLabel: 'Done', runner,
        setStartDisabled: value => events.push(['disabled', value]),
        setStatus: value => events.push(['status', value]),
        log: value => events.push(['log', value]), saveZip: async () => events.push('save-zip')
    });
    assert.deepEqual(events, [
        ['disabled', false], ['status', 'Done (2 failed)'], ['log', 'Done (2 failed)'], 'terminate'
    ]);
    events.length = 0;
    completeBatch({
        hasZip: true, failed: 0, doneLabel: 'Done', runner,
        setStartDisabled: value => events.push(['disabled', value]),
        setStatus: value => events.push(['status', value]),
        log: value => events.push(['log', value]), saveZip: async () => events.push('save-zip')
    });
    assert.deepEqual(events, [
        ['disabled', true], ['status', 'Saving ZIP: 0%'], ['log', 'Generating ZIP...'], 'terminate', 'save-zip'
    ]);
});

test('batch mode controller resolves active tabs and toggles mode-specific controls', () => {
    const classes = () => {
        const values = new Set(['hidden']);
        return { values, classList: { add: value => values.add(value), remove: value => values.delete(value) } };
    };
    const tab = () => {
        const item = { active: false, hasAttribute: name => name === 'active' && item.active };
        return item;
    };
    const decryptTab = tab(), encryptTab = tab(), restoreTab = tab();
    const decryptCode = classes(), helpKey = classes(), encryptOptions = classes();
    const controller = createBatchModeController({ decryptTab, encryptTab, restoreTab, decryptCode, helpKey, encryptOptions });
    encryptTab.active = true;
    assert.equal(controller.selected(), 'encrypt');
    controller.render(controller.selected());
    assert.equal(decryptCode.values.has('hidden'), false);
    assert.equal(helpKey.values.has('hidden'), false);
    assert.equal(encryptOptions.values.has('hidden'), false);
    encryptTab.active = false;
    restoreTab.active = true;
    controller.render(controller.selected());
    assert.equal(controller.selected(), 'restore');
    assert.equal(decryptCode.values.has('hidden'), true);
    assert.equal(helpKey.values.has('hidden'), true);
    assert.equal(encryptOptions.values.has('hidden'), true);
});

test('key detection routes found and missing keys through injected callbacks', () => {
    const file = new File(['data'], 'System.json');
    const calls = [];
    const detector = { detectEncryptionCode(wrapped, length, callback) {
        calls.push([wrapped, length]);
        callback('aabbcc');
    } };
    const found = [];
    detectKey({ detector, createFile: selected => ({ file: selected }), file,
        onKey: key => found.push(key), onMissing: () => found.push('missing') });
    assert.deepEqual(calls, [[{ file }, 16]]);
    assert.deepEqual(found, ['aabbcc']);
    detector.detectEncryptionCode = (_wrapped, _length, callback) => callback(null);
    detectKey({ detector, createFile: selected => ({ file: selected }), file,
        onKey: key => found.push(key), onMissing: () => found.push('missing') });
    assert.deepEqual(found, ['aabbcc', 'missing']);
});

test('browser selection filters resources, groups folders, and clears the input', () => {
    const folderInput = {
        files: [
        Object.assign(new File(['a'], 'a.rpgmvp'), { webkitRelativePath: 'Game/img/a.rpgmvp' }),
        Object.assign(new File(['x'], 'readme.txt'), { webkitRelativePath: 'Game/readme.txt' })
        ], value: 'picked'
    };
    const folderResult = collectBrowserSelection({ target: folderInput }, folderInput);
    assert.deepEqual(folderResult.folders.map(group => [group.name, group.files.length]), [['Game', 1]]);
    assert.equal(folderResult.directFiles.length, 0);
    assert.equal(folderInput.value, '');

    const fileInput = { files: [new File(['a'], 'a.rpgmvp'), new File(['b'], 'b.ogg')], value: 'picked' };
    const fileResult = collectBrowserSelection({ target: fileInput }, folderInput);
    assert.deepEqual(fileResult.directFiles.map(file => file.relativePath), ['a.rpgmvp', 'b.ogg']);
    assert.equal(fileResult.folders.length, 0);
    assert.equal(fileInput.value, '');
});

test('batch run state owns progress, failures, completion and ZIP-save locking', () => {
    const state = new BatchRunState();
    state.begin(4);
    assert.throws(() => state.begin(4), /already running/);
    assert.deepEqual(state.record(2, 1), { processing: true, processed: 2, total: 4, failed: 1, progress: 0.5 });
    state.finish(true);
    assert.equal(state.snapshot.processing, true);
    state.finish(false);
    assert.deepEqual(state.snapshot, { processing: false, processed: 2, total: 4, failed: 1, progress: 0.5 });
    state.reset();
    assert.equal(state.snapshot.total, 0);
    state.begin(1);
    state.cancel();
    assert.equal(state.snapshot.processing, false);
});

test('batch event binding routes browser file selection and native drops to injected actions', () => {
    const listeners = new Map();
    const element = () => ({
        classList: { add() {}, remove() {} },
        addEventListener(name, callback) { listeners.set(`${this.id || 'element'}:${name}`, callback); },
        click() {},
        close() {}, show() {},
        id: ''
    });
    const ids = ['tabs','dropZone','folderInput','fileInput','selectFolderBtn','selectFilesBtn','startBtn','detectKeyBtn','themeToggle','langToggle','clearQueueBtn','lightbox','closeLightbox','closeHelpBtn','helpDialog','helpContent'];
    const elements = Object.fromEntries(ids.map(id => [id, { ...element(), id }]));
    const documentListeners = new Map();
    const priorDocument = globalThis.document;
    globalThis.document = {
        addEventListener(name, callback) { documentListeners.set(name, callback); },
        querySelectorAll() { return []; }
    };
    let selected = 0;
    let nativeDrop = null;
    try {
        bindBatchEvents({
            elements, native: false,
            onModeChange() {}, onFileSelect() { selected++; }, onNativeFolder() {}, onNativeFiles() {}, onNativeKey() {},
            onDetectKey() {}, onStart() {}, onTheme() {}, onLanguage() {}, onClearQueue() {},
            onNativeDrop(data) { nativeDrop = data; }, translate: key => key
        });
        listeners.get('folderInput:change')({});
        assert.equal(selected, 1);
        bindBatchEvents({
            elements, native: true,
            onModeChange() {}, onFileSelect() {}, onNativeFolder() {}, onNativeFiles() {}, onNativeKey() {},
            onDetectKey() {}, onStart() {}, onTheme() {}, onLanguage() {}, onClearQueue() {},
            onNativeDrop(data) { nativeDrop = data; }, translate: key => key
        });
        const transfer = {};
        documentListeners.get('drop')({ preventDefault() {}, stopPropagation() {}, dataTransfer: transfer });
        assert.equal(nativeDrop, transfer);
    } finally {
        globalThis.document = priorDocument;
    }
});

test('batch orchestration reports output cancellation before creating workers', async () => {
    let workersCreated = 0;
    const result = await orchestrateBatch({
        files: [{ name: 'a.png' }], mode: 'folder', isNative: true, supportsBrowserFolder: true,
        chooseNativeFolder: async () => null,
        chooseBrowserFolder: async () => { throw new Error('unused'); },
        config: { mode: 'decrypt', key: 'key', header: { len: 0, signature: '', version: '', remain: '', ignoreFake: false }, isMz: false },
        workerCount: 1,
        createWorker: () => { workersCreated++; throw new Error('should not start'); },
        onResult() {}, onWorkerError() {}, onFinished() {}
    });
    assert.equal(result.status, 'cancelled');
    assert.equal(workersCreated, 0);
});

test('batch ZIP save reports saved, cancelled and failed outcomes', async () => {
    const zip = { generateInternalStream() {
        const listeners = {};
        return { on(event, callback) { listeners[event] = callback; return this; }, pause() {}, resume() { queueMicrotask(() => listeners.end?.()); } };
    } };
    const fileSystem = { writeBinaryFile: async () => {}, appendBinaryFile: async () => {}, move: async () => {}, remove: async () => {} };
    let saved = 0;
    assert.equal(await saveBatchZip({ chooseDestination: async () => 'out.zip', zip, fileSystem, onProgress() {}, onCancelled() {}, onSaved() { saved++; }, onError() {} }), 'saved');
    assert.equal(saved, 1);
    assert.equal(await saveBatchZip({ chooseDestination: async () => null, zip, fileSystem, onProgress() {}, onCancelled() {}, onSaved() {}, onError() {} }), 'cancelled');
    assert.equal(await saveBatchZip({ chooseDestination: async () => { throw new Error('save failure'); }, zip, fileSystem, onProgress() {}, onCancelled() {}, onSaved() {}, onError() {} }), 'failed');
});

test('batch input preparation reads native files and passes browser files through', async () => {
    const native = { path: '/game/a.rpgmvp', name: 'a.rpgmvp', relativePath: 'game/a.rpgmvp' };
    const reads = [];
    const preparedNative = await prepareBatchFiles([native], true, async path => {
        reads.push(path);
        return new ArrayBuffer(2);
    });
    assert.deepEqual(reads, [native.path]);
    assert.equal(preparedNative[0].buffer.byteLength, 2);

    const browserFile = new File(['payload'], 'b.rpgmvp');
    const preparedBrowser = await prepareBatchFiles([browserFile], false, async () => {
        assert.fail('browser inputs should not invoke the native reader');
    });
    assert.equal(preparedBrowser[0], browserFile);
});

test('resource detection accepts supported extensions case-insensitively', () => {
    for (const extension of SUPPORTED_RESOURCE_EXTENSIONS) {
        assert.equal(isSupportedResource(`Assets/CHARACTER.${extension.toUpperCase()}`), true);
    }
    assert.equal(isSupportedResource('readme.txt'), false);
    assert.equal(isSupportedResource('png'), true);
    assert.equal(isSupportedResource('no-extension'), false);
    assert.equal(isSupportedResource(''), false);
    assert.equal(isSupportedResource(null), false);
});

test('queue combines direct files and folders and removes entries independently', () => {
    const queue = new QueueModel();
    const direct = { name: 'direct.png' };
    const nested = { name: 'nested.ogg' };
    queue.addDirectFiles([direct]);
    const first = queue.addFolder([nested], 'game');
    const empty = queue.addFolder([], 'empty');

    assert.equal(first?.name, 'game');
    assert.equal(empty, null);
    assert.equal(nested.folderId, first?.id);
    assert.deepEqual(queue.batchFiles, [direct, nested]);

    queue.removeFolder(first.id);
    assert.deepEqual(queue.batchFiles, [direct]);
    queue.clearDirectFiles();
    assert.deepEqual(queue.batchFiles, []);
});

test('browser files group by root while preserving relative paths', () => {
    const files = [
        { name: 'a.png', webkitRelativePath: 'GameA/img/a.png' },
        { name: 'b.ogg', webkitRelativePath: 'GameA/audio/b.ogg' },
        { name: 'c.png', webkitRelativePath: 'GameB/img/c.png' },
        { name: 'loose.png', webkitRelativePath: '' }
    ];

    const groups = groupBrowserFolders(files);
    assert.deepEqual(groups.map(group => [group.name, group.files.length]), [
        ['GameA', 2],
        ['GameB', 1],
        ['Selected files', 1]
    ]);
    assert.equal(files[0].relativePath, 'GameA/img/a.png');
    assert.equal(files[3].relativePath, 'loose.png');
});

test('output paths normalize separators and reject traversal segments', () => {
    assert.deepEqual(getOutputPathParts('GameA\\img/Actor01.rpgmvp', 'Actor01.png'), ['GameA', 'img', 'Actor01.png']);
    assert.deepEqual(getOutputPathParts('../outside/Actor01.rpgmvp', 'Actor01.png'), ['outside', 'Actor01.png']);
    assert.equal(getZipEntryPath('GameA\\img\\Actor01.rpgmvp', 'Actor01.png'), 'GameA/img/Actor01.png');
});

test('native drop collection preserves multiple files and directory roots', async () => {
    const makeFileEntry = file => ({
        name: file.name,
        isFile: true,
        isDirectory: false,
        file(resolve) { resolve(file); }
    });
    const makeItem = (entry, file) => ({
        webkitGetAsEntry: () => entry,
        getAsFile: () => file
    });
    const first = new File(['a'], 'a.png');
    const second = new File(['b'], 'b.ogg');
    const nested = new File(['c'], 'c.m4a');
    const directory = {
        name: 'Game',
        isFile: false,
        isDirectory: true,
        createReader() {
            let read = false;
            return { readEntries(resolve) { resolve(read ? [] : (read = true, [makeFileEntry(nested)])); } };
        }
    };
    const transfer = {
        items: [makeItem(makeFileEntry(first), first), makeItem(makeFileEntry(second), second), makeItem(directory, null)],
        files: [first, second]
    };

    const result = await collectNativeDrop(transfer);
    assert.deepEqual(result.droppedFiles.map(file => file.name), ['a.png', 'b.ogg']);
    assert.deepEqual(result.directoryGroups.map(group => [group.name, group.files.map(file => file.relativePath)]), [
        ['Game', ['Game/c.m4a']]
    ]);
});

test('native drop queue merges directory fallbacks and queues unrelated files separately', () => {
    const directoryFiles = [{ name: 'inside.png', relativePath: 'Game/inside.png' }];
    const fallbackInside = { name: 'inside.png', relativePath: 'Game/inside.png' };
    const fallbackExtra = { name: 'extra.ogg', relativePath: 'Game/extra.ogg' };
    const unrelated = { name: 'loose.m4a', relativePath: 'Loose/loose.m4a' };
    const added = { folders: [], direct: [] };
    const result = queueNativeDrop({
        directoryGroups: [{ name: 'Game', files: directoryFiles }],
        droppedFiles: [fallbackInside, fallbackExtra, unrelated]
    }, {
        addFolder: (files, name) => added.folders.push({ name, files: [...files] }),
        addDirectFiles: files => added.direct.push(...files)
    });

    assert.deepEqual(added.folders.map(folder => [folder.name, folder.files.map(file => file.relativePath)]), [
        ['Game', ['Game/inside.png', 'Game/extra.ogg']]
    ]);
    assert.deepEqual(added.direct, [unrelated]);
    assert.deepEqual(result, { addedFolderCount: 1, addedDirectFileCount: 1, hasUnsupportedPaths: false });
});

test('queue actions block mutations during processing and refresh after accepted changes', () => {
    const queue = new QueueModel();
    const events = [];
    let processing = true;
    const actions = createQueueActions({
        queue,
        isProcessing: () => processing,
        refresh: () => events.push('refresh')
    });

    assert.equal(actions.addDirectFiles([{ name: 'locked.png', relativePath: 'locked.png' }]), false);
    assert.equal(queue.directFiles.length, 0);
    assert.deepEqual(events, []);

    processing = false;
    assert.equal(actions.addDirectFiles([{ name: 'open.png', relativePath: 'open.png' }]), true);
    assert.equal(actions.addFolder([{ name: 'inside.ogg', relativePath: 'Game/inside.ogg' }], 'Game'), true);
    assert.equal(actions.removeFolder(queue.folderQueue[0].id), true);
    assert.equal(actions.clearDirectFiles(), true);
    assert.equal(actions.clear(), true);
    assert.deepEqual(events, ['refresh', 'refresh', 'refresh', 'refresh', 'refresh']);
    assert.deepEqual(queue.batchFiles, []);
});

test('batch config controls use checked output and target versions with folder default', () => {
    const radio = (value, checked) => ({ value, checked });
    const config = readBatchConfigFromControls({
        key: '00112233445566778899aabbccddeeff',
        mode: 'encrypt',
        outputModes: [radio('zip', true), radio('folder', false)],
        targetVersions: [radio('mv', false), radio('mz', true)],
        verifyHeader: false
    });
    assert.equal(config.outputMode, 'zip');
    assert.equal(config.worker.isMz, true);
    assert.equal(config.worker.header.ignoreFake, true);
    const defaultConfig = readBatchConfigFromControls({
        key: '', mode: 'restore', outputModes: [], targetVersions: [], verifyHeader: true
    });
    assert.equal(defaultConfig.outputMode, 'folder');
    assert.equal(defaultConfig.worker.isMz, false);
});

test('key detection event binding forwards the first selected browser file only', () => {
    let changeListener;
    const input = {
        files: null,
        addEventListener(type, listener) {
            assert.equal(type, 'change');
            changeListener = listener;
        }
    };
    const selected = [];
    bindKeyDetectionEvents({ input, onBrowserFile: file => selected.push(file.name) });
    changeListener({ currentTarget: input });
    input.files = [{ name: 'key.dat' }, { name: 'ignored.dat' }];
    changeListener({ currentTarget: input });
    assert.deepEqual(selected, ['key.dat']);
});

test('batch environment hides browser inputs in native mode and warns on file protocol', () => {
    const hidden = [];
    const input = name => ({ style: { set display(value) { hidden.push([name, value]); } } });
    const warnings = [];
    configureBatchEnvironment({
        native: true,
        protocol: 'file:',
        browserFolderInput: input('folder'),
        browserFileInput: input('files'),
        browserKeyInput: input('key'),
        onFileProtocol: () => warnings.push('file-protocol')
    });
    assert.deepEqual(hidden, [['folder', 'none'], ['files', 'none'], ['key', 'none']]);
    assert.deepEqual(warnings, ['file-protocol']);
    configureBatchEnvironment({
        native: false,
        protocol: 'https:',
        browserFolderInput: input('folder'),
        browserFileInput: input('files'),
        browserKeyInput: input('key'),
        onFileProtocol: () => warnings.push('unexpected')
    });
    assert.equal(hidden.length, 3);
    assert.deepEqual(warnings, ['file-protocol']);
});

test('worker output handler records failures and publishes localized progress', async () => {
    const state = new BatchRunState();
    state.begin(2);
    const events = [];
    const snapshot = await processWorkerOutput({
        status: 'error', fileName: 'bad.png', relativePath: 'bad.png', error: 'invalid data'
    }, state, {
        outputMode: 'folder', hasOutputDirectory: false,
        writeFile: async () => {}, addZipFile: () => {}, addPreview: () => {}
    }, {
        progress: value => events.push(['progress', value]),
        status: value => events.push(['status', value]),
        log: message => events.push(['log', message]),
        processingLabel: () => 'Processing:',
        saveErrorLabel: () => 'Save failed'
    });

    assert.equal(snapshot.processed, 1);
    assert.equal(snapshot.failed, 1);
    assert.deepEqual(events, [
        ['log', 'Error: bad.png - invalid data'],
        ['progress', 0.5],
        ['status', 'Processing: 1/2']
    ]);
});

test('batch orchestration result resets cancelled runs and applies successful ZIP targets', () => {
    const events = [];
    const actions = {
        cancelledMessage: 'cancelled',
        workerUnavailableMessage: 'no workers',
        fallbackMessage: 'fallback',
        cancelRun: () => events.push('cancel'),
        setStartDisabled: value => events.push(['disabled', value]),
        showAlert: value => events.push(['alert', value]),
        log: value => events.push(['log', value]),
        applyTarget: (mode, handle) => events.push(['target', mode, handle]),
        startZip: () => events.push('zip')
    };
    assert.equal(applyBatchOrchestrationResult({ status: 'cancelled', target: { status: 'cancelled', mode: 'folder' } }, actions), false);
    assert.deepEqual(events, [['log', 'cancelled'], 'cancel', ['disabled', false]]);
    events.length = 0;
    assert.equal(applyBatchOrchestrationResult({
        status: 'started', target: { status: 'ready', mode: 'zip', handle: null }, runner: {}
    }, actions), true);
    assert.deepEqual(events, [['target', 'zip', null], 'zip']);
});

test('batch preflight skips busy runs, reports empty input, and prepares native files', async () => {
    const events = [];
    const callbacks = {
        readNativeFile: async path => new TextEncoder().encode(path).buffer,
        reportNoFiles: () => events.push('empty'),
        reportReadError: message => events.push(['error', message])
    };
    assert.deepEqual(await prepareBatchPreflight({
        processing: true, files: [{ path: 'busy.png', name: 'busy.png', relativePath: 'busy.png' }], native: true, ...callbacks
    }), { status: 'busy' });
    assert.deepEqual(await prepareBatchPreflight({ processing: false, files: [], native: false, ...callbacks }), { status: 'empty' });
    const prepared = await prepareBatchPreflight({
        processing: false,
        files: [{ path: 'Game/a.png', name: 'a.png', relativePath: 'a.png' }],
        native: true,
        ...callbacks
    });
    assert.equal(prepared.status, 'ready');
    assert.equal(new TextDecoder().decode(prepared.files[0].buffer), 'Game/a.png');
    assert.deepEqual(events, ['empty']);
});

test('worker pool dispatches in order and completes only after all workers return idle', () => {
    const messages = [];
    const finished = [];
    const workers = [
        { postMessage: message => messages.push(message) },
        { postMessage: message => messages.push(message) }
    ];
    const pending = [
        { name: 'one.png', relativePath: 'Game/one.png' },
        { name: 'two.ogg' },
        { name: 'three.m4a' }
    ];
    const config = {
        mode: 'decrypt', key: 'key',
        header: { len: 16, signature: 'sig', version: 'v', remain: 'r', ignoreFake: false },
        isMz: false
    };

    assert.equal(dispatchWorkerTasks(pending, workers, 2, config, () => finished.push('done')), false);
    assert.deepEqual(messages.map(message => [message.file.name, message.relativePath]), [
        ['one.png', 'Game/one.png'], ['two.ogg', 'two.ogg']
    ]);
    assert.deepEqual(pending.map(file => file.name), ['three.m4a']);
    assert.equal(workers.length, 0);

    workers.push({ postMessage: message => messages.push(message) });
    assert.equal(dispatchWorkerTasks(pending, workers, 2, config, () => finished.push('done')), false);
    assert.equal(finished.length, 0);
    workers.push({ postMessage() {} });
    assert.equal(dispatchWorkerTasks(pending, workers, 2, config, () => finished.push('done')), false);
    assert.equal(finished.length, 0);
    workers.push({ postMessage() {} });
    assert.equal(dispatchWorkerTasks(pending, workers, 2, config, () => finished.push('done')), true);
    assert.deepEqual(finished, ['done']);
});

test('native ZIP export waits for chunk writes before publishing the temporary file', async () => {
    const events = [];
    const listeners = {};
    let streamStep = 0;
    const zip = {
        generateInternalStream() {
            return {
                on(event, callback) { listeners[event] = callback; return this; },
                pause() {},
                resume() {
                    if (streamStep++ === 0) listeners.data(new Uint8Array([1, 2, 3]), { percent: 50 });
                    else listeners.end();
                }
            };
        }
    };
    const fileSystem = {
        async writeBinaryFile(path) { events.push(`create:${path}`); },
        async appendBinaryFile(path, buffer) {
            events.push(`append:${path}:${Array.from(new Uint8Array(buffer)).join(',')}`);
        },
        async move(source, destination) { events.push(`move:${source}:${destination}`); },
        async remove(path) { events.push(`remove:${path}`); }
    };
    const progress = [];

    await writeNativeZipAtomically(zip, fileSystem, 'result.zip', {
        onProgress: percent => progress.push(percent)
    });

    assert.deepEqual(events, [
        'create:result.zip.incomplete',
        'append:result.zip.incomplete:1,2,3',
        'move:result.zip.incomplete:result.zip'
    ]);
    assert.deepEqual(progress, [50]);
});

test('native ZIP export removes its partial file when writing fails', async () => {
    const events = [];
    const listeners = {};
    const zip = {
        generateInternalStream() {
            return {
                on(event, callback) { listeners[event] = callback; return this; },
                pause() {},
                resume() {
                    listeners.data(new Uint8Array([1]), { percent: 10 });
                }
            };
        }
    };
    const fileSystem = {
        async writeBinaryFile() {},
        async appendBinaryFile() { throw new Error('disk full'); },
        async move() { events.push('move'); },
        async remove(path) { events.push(`remove:${path}`); }
    };

    await assert.rejects(writeNativeZipAtomically(zip, fileSystem, 'failed.zip', { onProgress() {} }), /disk full/);
    assert.deepEqual(events, ['remove:failed.zip.incomplete']);
});

test('browser output creates the relative directory and closes the writable', async () => {
    const events = [];
    const root = {
        async getDirectoryHandle(name) {
            events.push(`directory:${name}`);
            return this;
        },
        async getFileHandle(name) {
            events.push(`file:${name}`);
            return { async createWritable() {
                return {
                    async write(blob) { events.push(`write:${blob.size}`); },
                    async close() { events.push('close'); }
                };
            } };
        }
    };

    await writeOutputFile(new Blob(['data']), 'Game/img/Actor.rpgmvp', 'Actor.png', root);
    assert.deepEqual(events, ['directory:Game', 'directory:img', 'file:Actor.png', 'write:4', 'close']);
});

test('native output creates parent directories and writes the destination', async () => {
    const events = [];
    const fs = {
        async getJoinedPath(base, ...parts) {
            return [base, ...parts].join('/');
        },
        async getStats(path) { events.push(`stats:${path}`); },
        async createDirectory(path) { events.push(`mkdir:${path}`); }
    };
    const writer = async path => events.push(`write:${path}`);

    await writeOutputFile(new Blob(['x']), 'Game/audio/theme.ogg', 'theme.ogg_', 'C:/out', fs, writer);
    assert.deepEqual(events, [
        'stats:C:/out/Game', 'stats:C:/out/Game/audio', 'write:C:/out/Game/audio/theme.ogg_'
    ]);
});

test('appearance controller follows system theme until the user selects a theme', () => {
    const classes = new Set();
    const body = { classList: {
        contains: name => classes.has(name),
        toggle(name, force) {
            const enabled = force ?? !classes.has(name);
            if (enabled) classes.add(name); else classes.delete(name);
            return enabled;
        }
    } };
    const icon = { textContent: '' };
    const controls = { toggle: { querySelector: () => icon }, label: { textContent: '' } };
    const values = new Map();
    let systemChange;
    const media = {
        matches: true,
        addEventListener(_type, callback) { systemChange = callback; }
    };
    const controller = new AppearanceController({
        body,
        controls,
        translate: key => `translated:${key}`,
        storage: {
            getItem: key => values.get(key) ?? null,
            setItem: (key, value) => values.set(key, value)
        },
        matchMedia: () => media
    });

    controller.initialize();
    assert.equal(body.classList.contains('dark-theme'), true);
    assert.equal(icon.textContent, 'brightness_2');
    assert.equal(controls.label.textContent, 'translated:theme.switchLight');
    systemChange({ matches: false });
    assert.equal(body.classList.contains('dark-theme'), false);
    assert.equal(controller.toggle(), 'dark');
    assert.equal(values.get('rpg-decrypter-theme'), 'dark');
});

test('image preview groups cards by relative directory and opens the lightbox', () => {
    const byId = new Map();
    const makeNode = tag => ({
        tag,
        children: [],
        classList: { remove() {} },
        append(...nodes) { this.children.push(...nodes); nodes.forEach(node => { node.parent = this; }); },
        appendChild(node) { this.append(node); return node; },
        addEventListener(type, callback) { this.listeners ??= {}; this.listeners[type] = callback; },
        querySelector(selector) { return this.children.find(node => node.selector === selector) ?? null; },
        set className(value) { this._className = value; if (value === 'directory-items') this.selector = '.directory-items'; },
        get className() { return this._className; }
    });
    globalThis.document = {
        getElementById: id => byId.get(id) ?? null,
        createElement: tag => {
            const node = makeNode(tag);
            Object.defineProperty(node, 'id', { set(value) { this._id = value; byId.set(value, this); }, get() { return this._id; } });
            return node;
        }
    };
    const root = makeNode('root');
    const lightbox = makeNode('lightbox');
    const lightboxImage = { src: '' };
    const preview = new ImagePreview({ root, lightbox, lightboxImage, createUrl: () => 'blob:test' });

    preview.add(new Blob(['png']), 'Actor.png', 'Game/img/Actor.png');
    const group = root.children[0];
    assert.equal(group.children[0].textContent, 'Game/img');
    const card = group.children[1].children[0];
    assert.equal(card.children[1].textContent, 'Actor.png');
    card.listeners.click();
    assert.equal(lightboxImage.src, 'blob:test');
});

test('queue list renders folders and direct files with distinct remove actions', () => {
    const makeNode = tag => ({
        tag,
        children: [],
        append(...nodes) { this.children.push(...nodes); },
        appendChild(node) { this.append(node); },
        addEventListener(type, callback) { this.listeners ??= {}; this.listeners[type] = callback; },
        set className(value) { this._className = value; },
        set textContent(value) { this._textContent = value; },
        get textContent() { return this._textContent; }
    });
    globalThis.document = { createElement: makeNode };
    const container = { innerHTML: 'old', children: [], appendChild(node) { this.children.push(node); } };
    const removed = [];
    renderQueueList(container, [{ id: 'folder-1', name: 'Game', displayName: 'Game', files: [{ name: 'a.png' }] }],
        [{ name: 'loose.png' }], { singleFiles: 'Selected files', remove: 'Remove' },
        id => removed.push(id), () => removed.push('direct'));

    assert.equal(container.innerHTML, '');
    assert.deepEqual(container.children.map(row => row.children[1].textContent), ['Game', 'Selected files']);
    container.children[0].children[3].listeners.click();
    container.children[1].children[3].listeners.click();
    assert.deepEqual(removed, ['folder-1', 'direct']);
});

test('batch config derives MZ and header options from selected controls', () => {
    const config = createBatchConfig({
        mode: 'encrypt', key: '0123456789abcdef', outputMode: 'zip',
        targetVersion: 'mz', verifyHeader: false
    });
    assert.equal(config.outputMode, 'zip');
    assert.equal(config.worker.mode, 'encrypt');
    assert.equal(config.worker.isMz, true);
    assert.equal(config.worker.key, '0123456789abcdef');
    assert.deepEqual(config.worker.header, {
        len: 16, signature: '5250474d56000000', version: '000301',
        remain: '0000000000', ignoreFake: true
    });
    assert.equal(createBatchConfig({
        mode: 'restore', key: '', outputMode: 'folder', targetVersion: 'mz', verifyHeader: true
    }).worker.isMz, false);
});

test('batch runner dispatches results, recycles workers and terminates after completion', async () => {
    const workers = [];
    const results = [];
    const errors = [];
    let finished = 0;
    const runner = new BatchRunner({
        files: [{ name: 'a.rpgmvp' }, { name: 'b.rpgmvp' }, { name: 'c.rpgmvp' }],
        config: {
            mode: 'decrypt', key: 'key', isMz: false,
            header: { len: 16, signature: 'sig', version: 'v', remain: 'r', ignoreFake: false }
        },
        workerCount: 2,
        createWorker: () => {
            const worker = {
                onmessage: null, onerror: null, sent: [], terminated: false,
                postMessage(message) { this.sent.push(message); },
                terminate() { this.terminated = true; }
            };
            workers.push(worker);
            return worker;
        },
        onResult: output => results.push(output.fileName),
        onWorkerError: error => errors.push(error.message),
        onFinished: () => finished++
    });

    assert.equal(runner.start(), true);
    assert.deepEqual(workers.map(worker => worker.sent.length), [1, 1]);
    const respond = async (worker, fileName) => {
        await worker.onmessage({
            data: { status: 'error', error: 'expected test result', fileName },
            target: worker
        });
    };
    await respond(workers[0], 'a.rpgmvp');
    assert.equal(workers[0].sent.length, 2);
    await respond(workers[1], 'b.rpgmvp');
    await respond(workers[0], 'c.rpgmvp');

    assert.deepEqual(results, ['a.rpgmvp', 'b.rpgmvp', 'c.rpgmvp']);
    assert.equal(finished, 1);
    assert.deepEqual(errors, []);
    assert.ok(workers.every(worker => worker.terminated));
});

test('worker result routes folder and ZIP output and previews only PNG success', async () => {
    const events = [];
    const blob = new Blob(['image']);
    const png = { status: 'success', blob, fileName: 'Actor.png', relativePath: 'img/Actor.png' };
    const folder = await handleWorkerResult(png, {
        outputMode: 'folder', hasOutputDirectory: true,
        writeFile: async (...args) => events.push(['write', ...args]),
        addZipFile: (...args) => events.push(['zip', ...args]),
        addPreview: (...args) => events.push(['preview', ...args])
    });
    assert.equal(folder.processed, 1);
    assert.equal(folder.failed, 0);
    assert.deepEqual(events.map(event => event[0]), ['write', 'preview']);
    events.length = 0;
    const zipped = await handleWorkerResult(png, {
        outputMode: 'zip', hasOutputDirectory: false,
        writeFile: async () => assert.fail('folder writer should not run'),
        addZipFile: (...args) => events.push(['zip', ...args]),
        addPreview: (...args) => events.push(['preview', ...args])
    });
    assert.equal(zipped.failed, 0);
    assert.equal(events[0][1], 'img/Actor.png');
    const failed = await handleWorkerResult({ status: 'error', fileName: 'bad.rpgmvp', error: 'invalid' }, {
        outputMode: 'zip', hasOutputDirectory: false,
        writeFile: async () => {}, addZipFile: () => {}, addPreview: () => {}
    });
    assert.equal(failed.failed, 1);
    assert.match(failed.error, /bad.rpgmvp - invalid/);
});

test('batch startup returns null when workers cannot be created', () => {
    const errors = [];
    const runner = startBatchWorkers({
        files: [{ name: 'a.rpgmvp' }],
        config: {
            mode: 'decrypt', key: 'key', isMz: false,
            header: { len: 16, signature: '', version: '', remain: '', ignoreFake: false }
        },
        workerCount: 1,
        createWorker: () => { throw new Error('blocked'); },
        onResult: () => {}, onWorkerError: error => errors.push(error.message), onFinished: () => {}
    });
    assert.equal(runner, null);
    assert.deepEqual(errors, ['blocked']);
});

test('output target chooses folder, reports cancellation and falls back to ZIP', async () => {
    const browserHandle = { getDirectoryHandle() {} };
    assert.deepEqual(await chooseOutputTarget({
        mode: 'folder', isNative: false, supportsBrowserFolder: true,
        chooseNativeFolder: async () => null, chooseBrowserFolder: async () => browserHandle
    }), { status: 'ready', mode: 'folder', handle: browserHandle });
    assert.deepEqual(await chooseOutputTarget({
        mode: 'folder', isNative: true, supportsBrowserFolder: true,
        chooseNativeFolder: async () => 'C:\\output\\', chooseBrowserFolder: async () => browserHandle
    }), { status: 'ready', mode: 'folder', handle: 'C:\\output\\' });
    assert.deepEqual(await chooseOutputTarget({
        mode: 'folder', isNative: false, supportsBrowserFolder: false,
        chooseNativeFolder: async () => null, chooseBrowserFolder: async () => browserHandle
    }), { status: 'fallback', mode: 'zip' });
    assert.deepEqual(await chooseOutputTarget({
        mode: 'folder', isNative: false, supportsBrowserFolder: true,
        chooseNativeFolder: async () => null, chooseBrowserFolder: async () => { throw new Error('cancel'); }
    }), { status: 'cancelled', mode: 'folder' });
});

test('RPGFile splits names and converts MV/MZ resource extensions', () => {
    const file = new RPGFile(new File(['x'], 'Actor01.rpgmvp'));
    assert.equal(file.name, 'Actor01');
    assert.equal(file.extension, 'rpgmvp');
    assert.equal(file.isEncryptedImg(), true);
    file.convertExtension(true);
    assert.equal(file.extension, 'png');
    file.convertExtension(false);
    assert.equal(file.extension, 'rpgmvp');

    file.rpgMakerMz = true;
    file.extension = 'ogg';
    file.convertExtension(false);
    assert.equal(file.extension, 'ogg_');
});

test('Decrypter encrypts and decrypts the payload using the fake header and key', () => {
    const key = '00112233445566778899aabbccddeeff';
    const payload = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 99, 100]);
    const decrypter = new Decrypter(key);
    const encrypted = decrypter.encrypt(payload.slice().buffer);

    assert.equal(decrypter.verifyFakeHeader(new Uint8Array(encrypted, 0, 16)), true);
    assert.deepEqual(new Uint8Array(decrypter.decrypt(encrypted)), payload);

    const corruptedHeader = encrypted.slice(0);
    new Uint8Array(corruptedHeader)[0] ^= 0xff;
    assert.throws(() => decrypter.decrypt(corruptedHeader), /Fake-Header don.t matches/);
});

test('Decrypter restores a standard PNG header before encrypted payload data', () => {
    const decrypter = new Decrypter('00112233445566778899aabbccddeeff');
    const input = Uint8Array.from({ length: 34 }, (_, index) => index);
    const restored = new Uint8Array(decrypter.restorePngHeader(input.buffer));

    assert.deepEqual(restored.slice(0, 16), Decrypter.getNormalPNGHeader(16));
    assert.deepEqual(restored.slice(16), input.slice(32));
});
