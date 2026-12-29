import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { Theme } from './common/theme';
import { Toasts } from './common/toasts';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    <router-outlet />
    <div class="toast-container position-fixed bottom-0 end-0 p-3" aria-live="polite">
      @for (toast of toasts.items(); track toast.id) {
        <div class="toast show text-bg-{{ toast.kind }} border-0">
          <div class="d-flex">
            <div class="toast-body">{{ toast.text }}</div>
            <button
              type="button"
              class="btn-close btn-close-white me-2 m-auto"
              aria-label="Dismiss"
              (click)="toasts.dismiss(toast.id)"
            ></button>
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    .toast-container {
      z-index: 1100;
    }
  `,
})
export class App {
  protected readonly toasts = inject(Toasts);
  /** Created here so that the theme also applies to the login page. */
  protected readonly theme = inject(Theme);
}
