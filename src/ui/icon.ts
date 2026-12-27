import brightness2 from '../assets/icons/brightness_2.svg?raw';
import brightness7 from '../assets/icons/brightness_7.svg?raw';
import close from '../assets/icons/close.svg?raw';
import createNewFolder from '../assets/icons/create_new_folder.svg?raw';
import expandMore from '../assets/icons/expand_more.svg?raw';
import folder from '../assets/icons/folder.svg?raw';
import folderOpen from '../assets/icons/folder_open.svg?raw';
import helpOutline from '../assets/icons/help_outline.svg?raw';
import imageSearch from '../assets/icons/image_search.svg?raw';
import language from '../assets/icons/language.svg?raw';
import lock from '../assets/icons/lock.svg?raw';
import lockOpen from '../assets/icons/lock_open.svg?raw';
import playArrow from '../assets/icons/play_arrow.svg?raw';
import search from '../assets/icons/search.svg?raw';
import settings from '../assets/icons/settings.svg?raw';

/**
 * Locally bundled Material Symbols SVGs (Apache-2.0). Only the icons used by
 * the app are kept so we do not ship the multi-megabyte variable font.
 */
const ICONS: Record<string, string> = {
    brightness_2: brightness2,
    brightness_7: brightness7,
    close,
    create_new_folder: createNewFolder,
    expand_more: expandMore,
    folder,
    folder_open: folderOpen,
    help_outline: helpOutline,
    image_search: imageSearch,
    language,
    lock,
    lock_open: lockOpen,
    play_arrow: playArrow,
    search,
    settings,
};

/**
 * Lightweight `<md-icon>` replacement that renders an inline SVG for the icon
 * name stored in its text content. The text-content API is kept so existing
 * call sites can continue assigning an icon name directly.
 */
class MdIconElement extends HTMLElement {
    private iconName = '';

    override get textContent(): string {
        return this.iconName;
    }

    override set textContent(value: string) {
        this.iconName = (value ?? '').trim();
        this.render();
    }

    connectedCallback(): void {
        if (!this.iconName) {
            this.iconName = super.textContent?.trim() ?? '';
        }
        this.setAttribute('aria-hidden', 'true');
        this.render();
    }

    private render(): void {
        const svg = ICONS[this.iconName];
        if (svg) {
            super.innerHTML = svg;
        } else {
            super.textContent = this.iconName;
        }
    }
}

if (typeof customElements !== 'undefined' && !customElements.get('md-icon')) {
    customElements.define('md-icon', MdIconElement);
}
