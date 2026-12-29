import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, inject, signal } from '@angular/core';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';

import { MAX_TEXT } from '../common/limits';
import { Toasts } from '../common/toasts';
import { UnreadableInput } from '../common/unreadable-input';
import { notBlank } from '../common/validators';
import { Store } from '../workspace/store';
import { Sprint } from './sprint.models';

function datesInOrder(group: AbstractControl): { dates: true } | null {
  const { startDate, endDate } = group.value as { startDate: string; endDate: string };
  return startDate && endDate && endDate < startDate ? { dates: true } : null;
}

@Component({
  selector: 'app-sprint-dialog',
  imports: [ReactiveFormsModule, UnreadableInput],
  template: `
    <form [formGroup]="form" (ngSubmit)="save()">
      <div class="modal-header">
        <h2 class="modal-title fs-5" id="sprint-title">
          {{ sprint ? 'Edit sprint' : 'Create sprint' }}
        </h2>
      </div>
      <div class="modal-body">
        <div class="mb-3">
          <label class="form-label" for="sprint-name">Name</label>
          <input
            id="sprint-name"
            class="form-control"
            formControlName="name"
            [maxLength]="maxLength"
          />
        </div>
        <div class="row mb-3">
          <div class="col">
            <label class="form-label" for="sprint-start">Start date</label>
            <input
              id="sprint-start"
              type="date"
              class="form-control"
              formControlName="startDate"
              [class.is-invalid]="form.controls.startDate.invalid"
              aria-describedby="sprint-start-error"
            />
            <div class="invalid-feedback" id="sprint-start-error">
              @if (form.controls.startDate.invalid) {
                Enter a complete date that exists.
              }
            </div>
          </div>
          <div class="col">
            <label class="form-label" for="sprint-end">End date</label>
            <input
              id="sprint-end"
              type="date"
              class="form-control"
              formControlName="endDate"
              [class.is-invalid]="form.controls.endDate.invalid || form.hasError('dates')"
              aria-describedby="sprint-dates-error"
            />
            <div class="invalid-feedback" id="sprint-dates-error">
              @if (form.controls.endDate.invalid) {
                Enter a complete date that exists.
              } @else if (form.hasError('dates')) {
                The end date is before the start date.
              }
            </div>
          </div>
        </div>
        <label class="form-label" for="sprint-goal">Goal</label>
        <textarea
          id="sprint-goal"
          class="form-control"
          rows="3"
          formControlName="goal"
          [maxLength]="maxLength"
        ></textarea>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-link" (click)="ref.close()">Cancel</button>
        <button type="submit" class="btn btn-primary" [disabled]="form.invalid || saving()">
          {{ sprint ? 'Save' : 'Create sprint' }}
        </button>
      </div>
    </form>
  `,
})
export class SprintDialog {
  protected readonly sprint = inject<Sprint | null>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<void>>(DialogRef);
  private readonly store = inject(Store);
  private readonly toasts = inject(Toasts);
  protected readonly maxLength = MAX_TEXT;
  protected readonly saving = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      name: [this.sprint?.name ?? `Sprint ${this.store.sprints().length + 1}`, notBlank],
      goal: [this.sprint?.goal ?? ''],
      startDate: [this.sprint?.startDate ?? ''],
      endDate: [this.sprint?.endDate ?? ''],
    },
    { validators: datesInOrder },
  );

  protected async save(): Promise<void> {
    if (this.form.invalid || this.saving()) {
      return;
    }
    this.saving.set(true);
    const value = this.form.getRawValue();
    const input = {
      name: value.name.trim(),
      goal: value.goal.trim() || null,
      startDate: value.startDate || null,
      endDate: value.endDate || null,
      status: this.sprint?.status ?? ('PLANNED' as const),
    };
    try {
      await (this.sprint
        ? this.store.updateSprint(this.sprint.sprintId, input)
        : this.store.createSprint(input));
      this.ref.close();
    } catch (error) {
      this.toasts.error(error);
      this.saving.set(false);
    }
  }
}
