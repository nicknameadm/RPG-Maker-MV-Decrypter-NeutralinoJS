export type Translate = (key: string) => string;
export type AppTheme = 'light' | 'dark';

export interface ThemeControls {
    toggle: HTMLElement;
    label: HTMLElement;
}

export interface AppearanceOptions {
    body: HTMLElement;
    controls: ThemeControls;
    translate: Translate;
    storage: Pick<Storage, 'getItem' | 'setItem'>;
    matchMedia?: (query: string) => MediaQueryList;
}

/** Controls saved/system-following theme state and its visible switch labels. */
export class AppearanceController {
    private systemTheme?: MediaQueryList;
    private readonly options: AppearanceOptions;
    private readonly onSystemChange = (event: MediaQueryListEvent): void => {
        this.apply(event.matches ? 'dark' : 'light');
        this.render();
    };

    constructor(options: AppearanceOptions) {
        this.options = options;
    }

    initialize(): void {
        const savedTheme = this.options.storage.getItem('rpg-decrypter-theme');
        const followsSystem = savedTheme !== 'dark' && savedTheme !== 'light';
        this.systemTheme = this.options.matchMedia?.('(prefers-color-scheme: dark)');
        const theme = savedTheme === 'dark' || (followsSystem && this.systemTheme?.matches) ? 'dark' : 'light';
        this.apply(theme);
        if (followsSystem) this.systemTheme?.addEventListener('change', this.onSystemChange);
        this.render();
    }

    toggle(): AppTheme {
        const theme = this.options.body.classList.contains('dark-theme') ? 'light' : 'dark';
        this.apply(theme);
        this.options.storage.setItem('rpg-decrypter-theme', theme);
        this.render();
        return theme;
    }

    render(): void {
        const isDark = this.options.body.classList.contains('dark-theme');
        this.options.controls.toggle.querySelector('md-icon')!.textContent = isDark ? 'brightness_2' : 'brightness_7';
        this.options.controls.label.textContent = this.options.translate(isDark ? 'theme.switchLight' : 'theme.switchDark');
    }

    private apply(theme: AppTheme): void {
        this.options.body.classList.toggle('dark-theme', theme === 'dark');
    }
}
