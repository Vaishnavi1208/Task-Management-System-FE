import { Component, input } from '@angular/core';

@Component({
  selector: 'app-labels',
  template: `
    @for (label of labels(); track label) {
      <span class="task-label">{{ label }}</span>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem;
    }
    :host:empty {
      display: none;
    }
  `,
})
export class Labels {
  readonly labels = input.required<readonly string[]>();
}
