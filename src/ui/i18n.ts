/**
 * Internationalization (i18n) Script
 */

type Language = 'en' | 'zh';
type TranslationKey = string;
type TranslationTable = Record<Language, Record<TranslationKey, string>>;

const translations: TranslationTable = {
    en: {
        "app.title": "RPG Decrypter",
        "tab.decrypt": "Decrypt",
        "tab.encrypt": "Encrypt",
        "tab.restore": "Restore",
        "drop.title": "Drop Folder Here",
        "drop.or": "or",
        "btn.selectFolder": "Select Folder",
        "btn.selectFiles": "Select Single Files",
        "card.settings": "Settings",
        "label.decryptKey": "Decryption Key",
        "btn.detectKey": "Detect from System.json",
        "label.targetVer": "Target Version:",
        "check.verifyHeader": "Verify/Add Fake Header",
        "label.outputMode": "Output Mode:",
        "radio.folder": "Folder (Direct Write)",
        "radio.zip": "ZIP Archive",
        "status.ready": "Ready",
        "status.processing": "Processing...",
        "status.done": "Done!",
        "btn.start": "Start",
        "label.log": "Process Log",
        "msg.noFiles": "No valid files selected.",
        "msg.enterKey": "Please enter a Decryption Key.",
        "msg.workerError": "Worker Error",
        "msg.saveError": "Save Error",
        "msg.zipDownloaded": "ZIP downloaded.",
        "msg.cancelled": "Cancelled.",
        "queue.singleFiles": "Selected files",
        "queue.remove": "Remove from queue",
        "queue.title": "Queue",
        "queue.clear": "Clear",
        "label.lang": "English",
        "theme.switchLight": "Switch to light",
        "theme.switchDark": "Switch to dark",
        "warn.fileProtocol": "WARNING: You are running this via 'file://' protocol. Web Workers usually fail in this mode.",
        "tooltip.theme": "Switch to light/dark mode",
        "tooltip.lang": "Switch language",
        "help.title": "Help",
        "help.close": "Close",
        "help.decryptKey": "The decryption key is required to decrypt files. You can find it in the 'System.json' file of the game (located in 'www/data/' or 'data/'). Use the 'Detect' button to automatically find it.",
        "help.fakeHeader": "RPG Maker games often use a fake header to prevent standard tools from opening the files. This option verifies and restores/adds this header to ensure compatibility with the game engine.",
        "help.outputMode": "Choose how to save the processed files. 'Folder' writes files directly to your disk (requires permission). 'ZIP Archive' creates a single compressed file, which is faster for many small files.",
        "help.targetVer": "Select the RPG Maker version the game was built with. MV and MZ use slightly different encryption methods."
    },
    zh: {
        "app.title": "RPG 解包器",
        "tab.decrypt": "解密",
        "tab.encrypt": "加密",
        "tab.restore": "恢复",
        "drop.title": "拖入文件夹",
        "drop.or": "或",
        "btn.selectFolder": "选择文件夹",
        "btn.selectFiles": "选择单个文件",
        "card.settings": "设置",
        "label.decryptKey": "解密密钥",
        "btn.detectKey": "从 System.json 检测",
        "label.targetVer": "目标版本:",
        "check.verifyHeader": "验证/添加伪造头",
        "label.outputMode": "输出模式:",
        "radio.folder": "文件夹 (直接写入)",
        "radio.zip": "ZIP 压缩包",
        "status.ready": "就绪",
        "status.processing": "处理中...",
        "status.done": "完成!",
        "btn.start": "开始",
        "label.log": "处理日志",
        "msg.noFiles": "未选择有效文件。",
        "msg.enterKey": "请输入解密密钥。",
        "msg.workerError": "Worker 错误",
        "msg.saveError": "保存错误",
        "msg.zipDownloaded": "ZIP 已下载。",
        "msg.cancelled": "已取消。",
        "queue.singleFiles": "单独文件",
        "queue.remove": "从队列中删除",
        "queue.title": "队列",
        "queue.clear": "清空",
        "label.lang": "中文",
        "theme.switchLight": "切换亮色",
        "theme.switchDark": "切换暗色",
        "warn.fileProtocol": "警告: 您正在使用 'file://' 协议运行。Web Workers 在此模式下通常会失败。",
        "tooltip.theme": "切换亮色/暗色",
        "tooltip.lang": "切换语言",
        "help.title": "帮助",
        "help.close": "关闭",
        "help.decryptKey": "解密文件需要密钥。您可以在游戏的 'System.json' 文件中找到它（位于 'www/data/' 或 'data/'）。使用 '检测' 按钮可以自动查找。",
        "help.fakeHeader": "RPG Maker 游戏通常使用伪造的文件头来防止标准工具打开文件。此选项验证并恢复/添加此文件头，以确与游戏引擎的兼容性。",
        "help.outputMode": "选择如何保存处理后的文件。'文件夹' 直接写入磁盘（需要权限）。'ZIP 压缩包' 创建一个压缩文件，对于大量小文件来说更快。",
        "help.targetVer": "选择游戏使用的 RPG Maker 版本。MV 和 MZ 使用略有不同的加密方法。"
    }
};

let activeLanguage: Language = 'en';

function isLanguage(value: string): value is Language {
    return value === 'en' || value === 'zh';
}

export function setLanguage(lang: string): void {
    if (!isLanguage(lang)) return;
    activeLanguage = lang;
    updatePage();
    localStorage.setItem('rpg-decrypter-lang', lang);
}

export function t(key: string): string {
    return translations[activeLanguage][key] || key;
}

export function updatePage(): void {
    document.querySelectorAll<HTMLElement>('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (key && translations[activeLanguage][key]) {
            // Handle input placeholders vs text content
            if (el instanceof HTMLInputElement && el.type === 'text') {
                // For text fields, we usually want label, but MD3 uses label attribute or floating label
                // MD3 web components might use 'label' attribute
                if (el.hasAttribute('label')) {
                    el.setAttribute('label', translations[activeLanguage][key]);
                } else {
                    el.placeholder = translations[activeLanguage][key];
                }
            } else if (el.tagName.startsWith('MD-')) {
                // Material Web Components
                if (el.hasAttribute('label')) {
                    el.setAttribute('label', translations[activeLanguage][key]);
                } else {
                    el.textContent = translations[activeLanguage][key];
                }
            } else {
                el.textContent = translations[activeLanguage][key];
            }
        }
    });

    // Update tooltips
    document.querySelectorAll<HTMLElement>('[data-i18n-tooltip]').forEach(el => {
        const key = el.getAttribute('data-i18n-tooltip');
        el.title = key ? translations[activeLanguage][key] || key : '';
    });
}

// Initialize
const savedLang = localStorage.getItem('rpg-decrypter-lang');
if (savedLang) {
    setLanguage(savedLang);
} else {
    // Auto-detect
    const browserLang = navigator.language.startsWith('zh') ? 'zh' : 'en';
    setLanguage(browserLang);
}

// Export for use in other scripts
export function currentLang(): Language {
    return activeLanguage;
}

declare global {
    interface Window {
        i18n: {
            setLanguage: typeof setLanguage;
            t: typeof t;
            currentLang: typeof currentLang;
        };
    }
}

window.i18n = {
    setLanguage,
    t,
    currentLang
};
