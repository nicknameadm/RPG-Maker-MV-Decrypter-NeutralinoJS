/**
 * Batch Processing Logic (M3 UI Version)
 */

var batchFiles = [];
var outputHandle = null;
var isProcessing = false;
var workers = [];
var idleWorkers = [];
var maxWorkers = navigator.hardwareConcurrency || 4;
var processedCount = 0;
var totalCount = 0;
var failedCount = 0;
var zipBatch = null;
var currentMode = 'decrypt'; // 'decrypt', 'encrypt', 'restore'
var outputMode = 'folder'; // 'folder', 'zip'

// UI Elements
var ui = {
    tabs: null,
    dropZone: null,
    folderInput: null,
    fileInput: null,
    selectFolderBtn: null,
    selectFilesBtn: null,
    startBtn: null,
    progressBar: null,
    statusText: null,
    fileCount: null,
    logPre: null,
    previewGrid: null,
    decryptCode: null,
    detectKeyBtn: null,
    encryptOptions: null,
    verifyHeader: null,
    themeToggle: null,
    langToggle: null,
    lightbox: null,
    lightboxImg: null,
    closeLightbox: null,
    helpDialog: null,
    helpContent: null,
    closeHelpBtn: null,
    helpKey: null
};

function initBatch() {
    // Bind UI Elements
    ui.tabs = document.getElementById('modeTabs');
    ui.dropZone = document.getElementById('dropZone');
    ui.folderInput = document.getElementById('folderInput');
    ui.fileInput = document.getElementById('fileInput');
    ui.selectFolderBtn = document.getElementById('selectFolderBtn');
    ui.selectFilesBtn = document.getElementById('selectFilesBtn');
    ui.startBtn = document.getElementById('startBatchBtn');
    ui.progressBar = document.getElementById('progressBar');
    ui.statusText = document.getElementById('statusText');
    ui.fileCount = document.getElementById('fileCount');
    ui.logPre = document.getElementById('batchLog');
    ui.previewGrid = document.getElementById('previewGrid');
    ui.decryptCode = document.getElementById('decryptCode');
    ui.detectKeyBtn = document.getElementById('detectKeyBtn');
    ui.encryptOptions = document.getElementById('encryptOptions');
    ui.verifyHeader = document.getElementById('verifyHeader');
    ui.themeToggle = document.getElementById('themeToggle');
    ui.langToggle = document.getElementById('langToggle');
    ui.lightbox = document.getElementById('lightbox');
    ui.lightboxImg = document.getElementById('lightboxImg');
    ui.closeLightbox = document.getElementById('closeLightbox');

    // Help Dialog Elements
    ui.helpDialog = document.getElementById('helpDialog');
    ui.helpContent = document.getElementById('helpContent');
    ui.closeHelpBtn = document.getElementById('closeHelpBtn');
    ui.helpKey = document.getElementById('helpKey');

    if (window.Neutralino) {
        ui.selectFolderBtn.addEventListener('click', selectNativeFolder);
        ui.selectFilesBtn.addEventListener('click', selectNativeFiles);
        ui.detectKeyBtn.addEventListener('click', detectNativeKey);
        document.getElementById('folderInput').style.display = 'none';
        document.getElementById('fileInput').style.display = 'none';
        document.getElementById('systemFileDetect').style.display = 'none';
    }

    // Event Listeners
    ui.tabs.addEventListener('change', handleModeChange);

    if (!window.Neutralino) {
    ui.folderInput.addEventListener('change', handleFileSelect);
    ui.fileInput.addEventListener('change', handleFileSelect);

    if (!window.Neutralino) {
        ui.selectFolderBtn.addEventListener('click', () => ui.folderInput.click());
        ui.selectFilesBtn.addEventListener('click', () => ui.fileInput.click());
    }
    }

    ui.startBtn.addEventListener('click', startBatch);
    if (!window.Neutralino) ui.detectKeyBtn.addEventListener('click', detectKey);
    ui.themeToggle.addEventListener('click', toggleTheme);
    ui.langToggle.addEventListener('click', toggleLang);

    // Lightbox
    ui.closeLightbox.addEventListener('click', () => ui.lightbox.classList.add('hidden'));
    ui.lightbox.addEventListener('click', (e) => {
        if (e.target === ui.lightbox) ui.lightbox.classList.add('hidden');
    });

    // Help Dialog
    ui.closeHelpBtn.addEventListener('click', () => ui.helpDialog.close());
    document.querySelectorAll('.help-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const key = e.currentTarget.getAttribute('data-help');
            ui.helpContent.textContent = window.i18n.t(key);
            ui.helpDialog.show();
        });
    });

    // Drag & Drop
    ui.dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        ui.dropZone.classList.add('drag-over');
    });
    ui.dropZone.addEventListener('dragleave', () => {
        ui.dropZone.classList.remove('drag-over');
    });
    ui.dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        ui.dropZone.classList.remove('drag-over');
        if (window.Neutralino) loadDroppedNativeFiles(e.dataTransfer);
        else handleFileSelect(e);
    });

    // Check for file protocol
    if (window.location.protocol === 'file:') {
        log(window.i18n.t('warn.fileProtocol'));
    }

    updateUIForMode();

    // Initial i18n update
    window.i18n.setLanguage(window.i18n.currentLang());
}

async function loadDroppedNativeFiles(dataTransfer) {
    const files = [];
    const items = Array.from(dataTransfer.items || []);

    async function visitEntry(entry, relativePath = '') {
        if (entry.isFile) {
            await new Promise((resolve, reject) => entry.file(file => {
                if (isSupportedResource(file.name)) {
                    file.relativePath = relativePath || file.name;
                    files.push(file);
                }
                resolve();
            }, reject));
            return;
        }

        if (!entry.isDirectory) return;
        const reader = entry.createReader();
        let entries;
        do {
            entries = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
            for (const child of entries) {
                const childRelativePath = relativePath
                    ? `${relativePath}/${child.name}`
                    : child.name;
                await visitEntry(child, childRelativePath);
            }
        } while (entries.length > 0);
    }

    try {
        for (const item of items) {
            const entry = item.webkitGetAsEntry?.();
            if (!entry) continue;
            await visitEntry(entry, entry.isDirectory ? '' : entry.name);
        }

        if (files.length === 0) {
            for (const file of Array.from(dataTransfer.files || [])) {
                if (!isSupportedResource(file.name)) continue;
                file.relativePath = file.webkitRelativePath || file.name;
                files.push(file);
            }
        }

        batchFiles = files;
        updateSelectedFiles();
        if (files.length === 0) {
            log('This desktop runtime does not expose dropped paths. Use the file or folder picker instead.');
        }
    } catch (error) {
        log(`Unable to read dropped folder: ${error.message || error}`);
    }
}

async function selectNativeFiles() {
    const paths = await Neutralino.os.showOpenDialog('Select files', {
        multiSelections: true,
        filters: [{ name: 'RPG Maker resources', extensions: ['rpgmvp', 'rpgmvm', 'rpgmvo', 'png_', 'ogg_', 'm4a_', 'png', 'ogg', 'm4a'] }]
    });
    if (paths?.length) await loadNativeFiles(paths);
}

async function selectNativeFolder() {
    const rootPath = await Neutralino.os.showFolderDialog('Select a game folder');
    if (!rootPath) return;
    const files = [];
    async function visit(directory, relative = '') {
        const entries = await Neutralino.filesystem.readDirectory(directory);
        for (const entry of entries) {
            const fullPath = `${directory}/${entry.entry}`;
            const relPath = relative ? `${relative}/${entry.entry}` : entry.entry;
            if (entry.type === 'DIRECTORY') await visit(fullPath, relPath);
            else if (isSupportedResource(entry.entry)) files.push({ path: fullPath, relativePath: relPath, name: entry.entry });
        }
    }
    try {
        await visit(rootPath);
        batchFiles = files;
        updateSelectedFiles();
    } catch (error) {
        log(`Unable to read selected folder: ${error.message || error}`);
    }
}

function isSupportedResource(name) {
    return ['rpgmvp', 'rpgmvm', 'rpgmvo', 'png_', 'ogg_', 'm4a_', 'png', 'ogg', 'm4a'].includes(name.split('.').pop().toLowerCase());
}

async function loadNativeFiles(paths) {
    batchFiles = paths.filter(path => isSupportedResource(path)).map(path => ({
        path,
        name: path.split(/[\\/]/).pop(),
        relativePath: path.split(/[\\/]/).pop()
    }));
    updateSelectedFiles();
}

function updateSelectedFiles() {
    ui.fileCount.textContent = `${batchFiles.length} files selected`;
    log(`Selected ${batchFiles.length} valid files.`);
    ui.progressBar.value = 0;
    processedCount = 0;
    failedCount = 0;
    ui.previewGrid.innerHTML = '';
}

async function detectNativeKey() {
    const paths = await Neutralino.os.showOpenDialog('Select System.json or encrypted image', {
        multiSelections: false,
        filters: [{ name: 'Key detection files', extensions: ['json', 'rpgmvp', 'png_'] }]
    });
    if (!paths?.length) return;
    const file = await nativeFile(paths[0]);
    Decrypter.detectEncryptionCode(new RPGFile(file, null), 16, key => {
        if (key) {
            ui.decryptCode.value = key;
            log(`Key detected: ${key}`);
            alert(`Key found: ${key}`);
        } else alert('Key not found in file.');
    });
}

async function nativeFile(path) {
    const data = await Neutralino.filesystem.readBinaryFile(path);
    return new File([data], path.split(/[\\/]/).pop());
}

function handleModeChange(e) {
    if (document.getElementById('tab-decrypt').active) currentMode = 'decrypt';
    else if (document.getElementById('tab-encrypt').active) currentMode = 'encrypt';
    else if (document.getElementById('tab-restore').active) currentMode = 'restore';

    updateUIForMode();
}

function updateUIForMode() {
    if (currentMode === 'decrypt') {
        ui.decryptCode.classList.remove('hidden');
        ui.helpKey.classList.remove('hidden');
        ui.encryptOptions.classList.add('hidden');
    } else if (currentMode === 'encrypt') {
        ui.decryptCode.classList.remove('hidden');
        ui.helpKey.classList.remove('hidden');
        ui.encryptOptions.classList.remove('hidden');
    } else if (currentMode === 'restore') {
        ui.decryptCode.classList.add('hidden');
        ui.helpKey.classList.add('hidden');
        ui.encryptOptions.classList.add('hidden');
    }
}

function toggleTheme() {
    document.body.classList.toggle('dark-theme');
    const icon = ui.themeToggle.querySelector('md-icon');
    icon.textContent = document.body.classList.contains('dark-theme') ? 'light_mode' : 'dark_mode';
}

function toggleLang() {
    const newLang = window.i18n.currentLang() === 'en' ? 'zh' : 'en';
    window.i18n.setLanguage(newLang);
}

function handleFileSelect(e) {
    let files = [];
    if (e.dataTransfer) {
        files = Array.from(e.dataTransfer.files);
    } else {
        files = Array.from(e.target.files);
    }

    batchFiles = files.filter(f => {
        const ext = f.name.split('.').pop().toLowerCase();
        return ['rpgmvp', 'rpgmvm', 'rpgmvo', 'png_', 'ogg_', 'm4a_', 'png', 'ogg', 'm4a'].includes(ext);
    });

    ui.fileCount.textContent = `${batchFiles.length} files selected`; // i18n todo: dynamic count
    log(`Selected ${batchFiles.length} valid files.`);

    ui.progressBar.value = 0;
    processedCount = 0;
    ui.previewGrid.innerHTML = '';
}

function log(msg) {
    ui.logPre.textContent = msg + '\n' + ui.logPre.textContent.substring(0, 1000);
    console.log(msg);
}

function detectKey() {
    document.getElementById('systemFileDetect').click();
}

document.getElementById('systemFileDetect').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    Decrypter.detectEncryptionCode(new RPGFile(file, null), 16, (key) => {
        if (key) {
            ui.decryptCode.value = key;
            log(`Key detected: ${key}`);
            alert(`Key found: ${key}`);
        } else {
            alert('Key not found in file.');
        }
    });
});


async function startBatch() {
    if (isProcessing) return;
    if (batchFiles.length === 0) {
        alert(window.i18n.t('msg.noFiles'));
        return;
    }

    if (window.Neutralino) {
        try {
            batchFiles = await Promise.all(batchFiles.map(async file => {
                if (file instanceof File) return file;
                return {
                    ...file,
                    buffer: await Neutralino.filesystem.readBinaryFile(file.path)
                };
            }));
        } catch (error) {
            log(`Unable to read selected files: ${error.message || error}`);
            return;
        }
    }

    const key = ui.decryptCode.value;

    if (currentMode !== 'restore' && !key) {
        alert(window.i18n.t('msg.enterKey'));
        return;
    }

    // Get Output Mode
    const outputRadios = document.getElementsByName('outputMode');
    for (const r of outputRadios) {
        if (r.checked) outputMode = r.value;
    }

    let isMz = false;
    if (currentMode === 'encrypt') {
        const radios = document.getElementsByName('targetVer');
        for (const r of radios) {
            if (r.checked && r.value === 'mz') isMz = true;
        }
    }

    const header = {
        len: 16,
        signature: "5250474d56000000",
        version: "000301",
        remain: "0000000000",
        ignoreFake: !ui.verifyHeader.checked
    };

    isProcessing = true;
    processedCount = 0;
    totalCount = batchFiles.length;
    ui.startBtn.disabled = true;
    ui.statusText.textContent = window.i18n.t('status.processing');

    outputHandle = null;
    zipBatch = null;

        if (outputMode === 'folder') {
        if (window.Neutralino) {
            try {
                outputHandle = await Neutralino.os.showFolderDialog('Select output folder');
                if (!outputHandle) throw new Error('cancelled');
            } catch (e) {
                log(window.i18n.t('msg.cancelled'));
                isProcessing = false;
                ui.startBtn.disabled = false;
                return;
            }
        } else if ('showDirectoryPicker' in window) {
            try {
                outputHandle = await window.showDirectoryPicker();
            } catch (e) {
                log(window.i18n.t('msg.cancelled'));
                isProcessing = false;
                ui.startBtn.disabled = false;
                return;
            }
        } else {
            // Fallback to ZIP if API not supported
            log("File System Access API not supported. Falling back to ZIP.");
            outputMode = 'zip';
        }
    }

        if (outputMode === 'zip') {
        zipBatch = new JSZip();
    }

    workers = [];
    idleWorkers = [];
    for (let i = 0; i < maxWorkers; i++) {
        try {
            const w = new Worker('scripts/worker.js');
            w.onmessage = handleWorkerMessage;
            w.onerror = (e) => log(`${window.i18n.t('msg.workerError')}: ${e.message}`);
            workers.push(w);
            idleWorkers.push(w);
        } catch (e) {
            log(`Failed to create worker: ${e.message}`);
        }
    }

    if (workers.length === 0) {
        alert("Could not create workers. Check console.");
        isProcessing = false;
        ui.startBtn.disabled = false;
        return;
    }

    currentRunConfig = { key, mode: currentMode, header, isMz };
    processQueue();
}

var currentRunConfig = {};

function processQueue() {
    while (idleWorkers.length > 0 && batchFiles.length > 0) {
        const file = batchFiles.shift();
        const worker = idleWorkers.pop();

        worker.postMessage({
            file: file,
            mode: currentRunConfig.mode,
            key: currentRunConfig.key,
            header: currentRunConfig.header,
            isMz: currentRunConfig.isMz,
            relativePath: file.relativePath || file.name
        });
    }

    if (batchFiles.length === 0 && idleWorkers.length === workers.length) {
        finishBatch();
    }
}

async function handleWorkerMessage(e) {
    const data = e.data;
    const worker = e.target;

    if (data.status === 'success') {
        try {
            if (outputMode === 'folder' && outputHandle) {
                await saveFileToDisk(data.blob, data.relativePath, data.fileName);
            } else if (zipBatch) {
                const pathParts = data.relativePath.split(/[\\/]/);
                pathParts.pop();
                pathParts.push(data.fileName);
                zipBatch.file(pathParts.join('/'), data.blob);
            }
        } catch (error) {
            failedCount++;
            log(`${window.i18n.t('msg.saveError')} (${data.fileName}): ${error.message || error}`);
        }

        if (data.fileName.endsWith('.png')) {
            addPreview(data.blob, data.fileName, data.relativePath);
        }

        processedCount++;
    } else {
        failedCount++;
        log(`Error: ${data.fileName} - ${data.error}`);
        processedCount++;
    }

    const percent = totalCount > 0 ? (processedCount / totalCount) : 0;
    ui.progressBar.value = percent;
    ui.statusText.textContent = `${window.i18n.t('status.processing')} ${processedCount}/${totalCount}`;

    idleWorkers.push(worker);
    processQueue();
}

async function saveFileToDisk(blob, relativePath, fileName) {
    if (!outputHandle) throw new Error('No output directory was selected.');
        const pathParts = relativePath.split(/[\\/]/);
        pathParts.pop();
        pathParts.push(fileName);

        if (window.Neutralino) {
            const safeParts = pathParts.filter(part => part && part !== '.' && part !== '..');
            if (safeParts.length === 0) throw new Error('Invalid output file path.');
            const destination = await Neutralino.filesystem.getJoinedPath(outputHandle, ...safeParts);
            const parentParts = [...safeParts];
            parentParts.pop();
            let parent = outputHandle;
            for (const part of parentParts) {
                parent = await Neutralino.filesystem.getJoinedPath(parent, part);
                try {
                    await Neutralino.filesystem.getStats(parent);
                } catch {
                    try {
                        await Neutralino.filesystem.createDirectory(parent);
                    } catch (error) {
                        await Neutralino.filesystem.getStats(parent);
                    }
                }
            }
            await writeNativeBlob(destination, blob);
            return;
        }
        let current = outputHandle;
        for (let i = 0; i < pathParts.length - 1; i++) {
            // Skip empty parts if any
            if (!pathParts[i]) continue;
            current = await current.getDirectoryHandle(pathParts[i], { create: true });
        }
        const fileHandle = await current.getFileHandle(pathParts[pathParts.length - 1], { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(blob);
        await writable.close();
}

function addPreview(blob, name, relativePath) {
    // Determine directory
        const pathParts = relativePath.split(/[\\/]/);
    pathParts.pop(); // remove filename
    const dirName = pathParts.length > 0 ? pathParts.join('/') : 'Root';

    // Find or create directory section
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

        dirSection.appendChild(header);
        dirSection.appendChild(items);
        ui.previewGrid.appendChild(dirSection);
    }

    const itemsContainer = dirSection.querySelector('.directory-items');

    const card = document.createElement('div');
    card.className = 'preview-card';

    const img = document.createElement('img');
    img.className = 'preview-image';
    const url = URL.createObjectURL(blob);
    img.src = url;

    const info = document.createElement('div');
    info.className = 'preview-info';
    info.textContent = name;
    info.title = name;

    card.appendChild(img);
    card.appendChild(info);

    // Lightbox event
    card.addEventListener('click', () => {
        ui.lightboxImg.src = url;
        ui.lightbox.classList.remove('hidden');
    });

    itemsContainer.appendChild(card);
}

function finishBatch() {
    isProcessing = Boolean(zipBatch);
    ui.startBtn.disabled = isProcessing;
    ui.statusText.textContent = window.i18n.t('status.done');
    if (failedCount) ui.statusText.textContent += ` (${failedCount} failed)`;
    log(failedCount
        ? `${window.i18n.t('status.done')} (${failedCount} failed)`
        : window.i18n.t('status.done'));

    workers.forEach(w => w.terminate());
    workers = [];

    if (zipBatch) {
        ui.progressBar.value = 0;
        ui.progressBar.style.display = 'block';
        ui.statusText.textContent = 'Saving ZIP: 0%';
        log('Generating ZIP...');
        saveBatchZip();
    }
}

async function saveZip(blob, fileName) {
    try {
        if (window.Neutralino) {
            const destination = await Neutralino.os.showSaveDialog('Save ZIP archive', {
                defaultPath: fileName,
                filters: [{ name: 'ZIP archive', extensions: ['zip'] }]
            });
            if (!destination) {
                log(window.i18n.t('msg.cancelled'));
                return;
            }
            await writeNativeBlob(destination, blob);
        } else {
            saveAs(blob, fileName);
        }
        log(window.i18n.t('msg.zipDownloaded'));
    } catch (error) {
        log(`${window.i18n.t('msg.saveError')}: ${error.message || error}`);
    }
}

async function writeNativeBlob(destination, blob) {
    const chunkSize = 1024 * 1024;
    let firstChunk = true;
    for (let offset = 0; offset < blob.size; offset += chunkSize) {
        const buffer = await blob.slice(offset, offset + chunkSize).arrayBuffer();
        if (firstChunk) {
            await Neutralino.filesystem.writeBinaryFile(destination, buffer);
            firstChunk = false;
        } else {
            await Neutralino.filesystem.appendBinaryFile(destination, buffer);
        }
    }
    if (firstChunk) await Neutralino.filesystem.writeBinaryFile(destination, new ArrayBuffer(0));
}

async function saveBatchZip() {
    let partialDestination = null;
    let selectedDestination = null;
    try {
        selectedDestination = await Neutralino.os.showSaveDialog('Save ZIP archive', {
            defaultPath: 'batch_output.zip',
            filters: [{ name: 'ZIP archive', extensions: ['zip'] }]
        });
        if (!selectedDestination) {
            log(window.i18n.t('msg.cancelled'));
            return;
        }

        partialDestination = `${selectedDestination}.incomplete`;
        await Neutralino.filesystem.writeBinaryFile(partialDestination, new ArrayBuffer(0));
        ui.progressBar.value = 0;
        ui.statusText.textContent = 'Generating and writing ZIP: 0%';
        const stream = zipBatch.generateInternalStream({ type: 'uint8array', streamFiles: true });
        let lastProgress = 0;
        let streamEnded = false;
        let pendingWrites = 0;
        await new Promise((resolve, reject) => {
            const complete = () => {
                if (streamEnded && pendingWrites === 0) resolve();
            };
            stream.on('data', (chunk, meta) => {
                stream.pause();
                pendingWrites++;
                const chunkBuffer = chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength);
                const write = Neutralino.filesystem.appendBinaryFile(partialDestination, chunkBuffer);
                write.then(() => {
                    pendingWrites--;
                    lastProgress = Math.max(lastProgress, meta?.percent || 0);
                    ui.progressBar.value = lastProgress / 100;
                    ui.statusText.textContent = `Generating and writing ZIP: ${Math.floor(lastProgress)}%`;
                    stream.resume();
                    complete();
                }, reject);
            });
            stream.on('error', reject);
            stream.on('end', () => {
                streamEnded = true;
                complete();
            });
            stream.resume();
        });
        await Neutralino.filesystem.move(partialDestination, selectedDestination);
        partialDestination = null;
        ui.progressBar.value = 1;
        ui.statusText.textContent = window.i18n.t('status.done');
        log(window.i18n.t('msg.zipDownloaded'));
    } catch (error) {
        ui.statusText.textContent = 'ZIP save failed.';
        ui.progressBar.value = 0;
        if (partialDestination) {
            try {
                await Neutralino.filesystem.remove(partialDestination);
                log('Removed incomplete ZIP file.');
            } catch (cleanupError) {
                log(`Could not remove incomplete ZIP: ${cleanupError.message || cleanupError}`);
            }
        }
        log(`${window.i18n.t('msg.saveError')}: ${error.message || error}`);
    } finally {
        zipBatch = null;
        isProcessing = false;
        ui.startBtn.disabled = false;
    }
}

window.addEventListener('load', initBatch);
