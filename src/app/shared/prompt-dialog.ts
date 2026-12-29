import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, inject, signal } from '@angular/core';

import { MAX_TEXT } from '../core/models';

export interface PromptData {
  title: string;
  message?: string;
  confirmLabel: string;
  danger?: boolean;
  /** Asks for a line of text. */
  input?: { label: string; value: string };
  /** Asks for one of these choices. */
  choices?: { label: string; options: { value: string; label: string }[] };
}

/** Closes with the entered text or choice ('' for a plain confirmation), or undefined on cancel. */
@Component({
  selector: 'app-prompt-dialog',
  template: `
    <form (submit)="confirm($event)">
      <div class="modal-header">
        <h2 class="modal-title fs-5" id="prompt-title">{{ data.title }}</h2>
      </div>
      <div class="modal-body">
        @if (data.message) {
          <p>{{ data.message }}</p>
        }
        @if (data.input; as field) {
          <label class="form-label" for="prompt-value">{{ field.label }}</label>
          <input
            id="prompt-value"
            class="form-control"
            [maxLength]="maxLength"
            [value]="value()"
            (input)="value.set($any($event.target).value)"
          />
        }
        @if (data.choices; as choices) {
          <label class="form-label" for="prompt-value">{{ choices.label }}</label>
          <select
            id="prompt-value"
            class="form-select"
            (change)="value.set($any($event.target).value)"
          >
            @for (option of choices.options; track option.value) {
              <option [value]="option.value">{{ option.label }}</option>
            }
          </select>
        }
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-link" (click)="ref.close()">Cancel</button>
        <button
          type="submit"
          class="btn"
          [class.btn-danger]="data.danger"
          [class.btn-primary]="!data.danger"
          [disabled]="data.input && !value().trim()"
        >
          {{ data.confirmLabel }}
        </button>
      </div>
    </form>
  `,
})
export class PromptDialog {
  protected readonly data = inject<PromptData>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<string>>(DialogRef);
  protected readonly maxLength = MAX_TEXT;
  protected readonly value = signal(
    this.data.input?.value ?? this.data.choices?.options[0]?.value ?? '',
  );

  protected confirm(event: Event): void {
    event.preventDefault();
    this.ref.close(this.value().trim());
  }
}
