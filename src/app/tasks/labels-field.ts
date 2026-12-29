import { Component, ElementRef, computed, input, model, output, viewChild } from '@angular/core';

import { MAX_LABEL, MAX_LABELS } from './task.models';

/** Labels as removable chips. Enter or a comma adds what was typed, and so does `commit`. */
@Component({
  selector: 'app-labels-field',
  template: `
    <label class="form-label" for="task-labels">Labels</label>
    @if (labels().length) {
      <ul class="list-unstyled d-flex flex-wrap gap-1 mb-2">
        @for (label of labels(); track label) {
          <li class="task-label d-flex align-items-center">
            <span class="text-break">{{ label }}</span>
            <button
              type="button"
              class="btn btn-sm border-0 p-0 ms-1 lh-1"
              [attr.aria-label]="'Remove label ' + label"
              (click)="remove(label)"
            >
              <i class="bi bi-x" aria-hidden="true"></i>
            </button>
          </li>
        }
      </ul>
    }
    <input
      #field
      id="task-labels"
      class="form-control"
      list="task-label-suggestions"
      autocomplete="off"
      [placeholder]="full() ? 'No more labels fit' : 'Type a label and press Enter'"
      [disabled]="full()"
      [maxLength]="maxLength"
      (input)="typed()"
      (keydown.enter)="$event.preventDefault(); commit()"
    />
    <datalist id="task-label-suggestions">
      @for (label of unused(); track label) {
        <option [value]="label"></option>
      }
    </datalist>
  `,
})
export class LabelsField {
  readonly labels = model.required<string[]>();
  readonly suggestions = input<string[]>([]);
  /** Something was typed that is not a label yet. */
  readonly typing = output();
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  protected readonly maxLength = MAX_LABEL;
  protected readonly full = computed(() => this.labels().length >= MAX_LABELS);
  protected readonly unused = computed(() =>
    this.suggestions().filter((label) => !this.labels().includes(label)),
  );

  protected typed(): void {
    this.typing.emit();
    if (this.field().nativeElement.value.includes(',')) {
      this.commit();
    }
  }

  /** Not done when the field loses focus: a new label would move the button being clicked. */
  commit(): void {
    const field = this.field().nativeElement;
    const added = field.value
      .split(',')
      .map((label) => label.trim().toLowerCase())
      .filter((label) => label);
    field.value = '';
    if (added.length) {
      this.labels.set([...new Set([...this.labels(), ...added])].slice(0, MAX_LABELS));
    }
  }

  protected remove(label: string): void {
    this.labels.update((labels) => labels.filter((l) => l !== label));
  }
}
