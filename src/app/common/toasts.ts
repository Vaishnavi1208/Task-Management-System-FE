import { Injectable, signal } from '@angular/core';

import { errorMessage } from './errors';

export interface Toast {
  id: number;
  text: string;
  kind: 'success' | 'danger';
}

@Injectable({ providedIn: 'root' })
export class Toasts {
  private nextId = 0;
  readonly items = signal<Toast[]>([]);

  success(text: string): void {
    this.show(text, 'success', 4000);
  }

  error(error: unknown): void {
    this.show(errorMessage(error), 'danger', 8000);
  }

  dismiss(id: number): void {
    this.items.update((items) => items.filter((item) => item.id !== id));
  }

  private show(text: string, kind: Toast['kind'], duration: number): void {
    const id = this.nextId++;
    this.items.update((items) => [...items, { id, text, kind }]);
    setTimeout(() => this.dismiss(id), duration);
  }
}
