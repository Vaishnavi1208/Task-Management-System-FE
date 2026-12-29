import { DOCUMENT, Injectable, effect, inject, signal } from '@angular/core';

const STORAGE_KEY = 'taskflow.theme';

@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly document = inject(DOCUMENT);
  readonly dark = signal(this.initial());

  constructor() {
    effect(() => {
      this.document.documentElement.dataset['bsTheme'] = this.dark() ? 'dark' : 'light';
    });
  }

  toggle(): void {
    this.dark.update((dark) => !dark);
    localStorage.setItem(STORAGE_KEY, this.dark() ? 'dark' : 'light');
  }

  /** The saved choice, or else the system preference. */
  private initial(): boolean {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved
      ? saved === 'dark'
      : !!this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)').matches;
  }
}
