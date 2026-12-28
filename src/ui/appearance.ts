export type Translate = (key: string) => string;
export type AppTheme = 'system' | 'light' | 'dark';

export interface ThemeControls {
  toggle: HTMLElement;
  label: HTMLElement;
}

export interface AppearanceOptions {
  root: HTMLElement;
  controls: ThemeControls;
  translate: Translate;
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  matchMedia?: (query: string) => MediaQueryList;
}

/** Controls saved/system-following theme state and its visible switch labels. */
export class AppearanceController {
  private systemTheme?: MediaQueryList;
  private preference: AppTheme = 'system';
  private readonly options: AppearanceOptions;
  private readonly onSystemChange = (event: MediaQueryListEvent): void => {
    if (this.preference === 'system') this.render();
  };

  constructor(options: AppearanceOptions) {
    this.options = options;
  }

  initialize(): void {
    const savedTheme = this.options.storage.getItem('rpg-decrypter-theme');
    this.preference = savedTheme === 'dark' || savedTheme === 'light' ? savedTheme : 'system';
    this.systemTheme = this.options.matchMedia?.('(prefers-color-scheme: dark)');
    this.apply();
    this.systemTheme?.addEventListener('change', this.onSystemChange);
    this.render();
  }

  toggle(): AppTheme {
    const systemDark = this.systemTheme?.matches ?? false;
    this.preference =
      this.preference === 'system'
        ? systemDark
          ? 'light'
          : 'dark'
        : this.preference === 'light'
          ? systemDark
            ? 'dark'
            : 'system'
          : systemDark
            ? 'system'
            : 'light';
    if (this.preference === 'system') this.options.storage.removeItem('rpg-decrypter-theme');
    else this.options.storage.setItem('rpg-decrypter-theme', this.preference);
    this.apply();
    this.render();
    return this.preference;
  }

  render(): void {
    const systemDark = this.systemTheme?.matches ?? false;
    const effectiveDark =
      this.preference === 'dark' || (this.preference === 'system' && systemDark);
    this.options.controls.toggle.querySelector('md-icon')!.textContent =
      this.preference === 'system'
        ? 'desktop_windows'
        : effectiveDark
          ? 'brightness_2'
          : 'brightness_7';
    this.options.controls.label.textContent = this.options.translate(`theme.${this.preference}`);
  }

  private apply(): void {
    if (this.preference === 'system') this.options.root.removeAttribute('data-theme');
    else this.options.root.setAttribute('data-theme', this.preference);
  }
}
