import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';

import { isOverdue } from '../core/filter';
import { Task } from '../core/models';

@Component({
  selector: 'app-due-date',
  imports: [DatePipe],
  template: `
    @if (task().dueDate; as due) {
      <span class="small text-nowrap" [class.text-danger-emphasis]="overdue()">
        <i class="bi bi-calendar-event me-1" aria-hidden="true"></i>
        {{ due | date: format() }}
        @if (overdue()) {
          <strong>Overdue</strong>
        }
      </span>
    }
  `,
})
export class DueDate {
  readonly task = input.required<Task>();
  /** Leaves out the current year, to fit on a card. */
  protected readonly format = computed(() =>
    this.task().dueDate?.startsWith(`${new Date().getFullYear()}-`) ? 'd MMM' : 'd MMM y',
  );
  protected readonly overdue = computed(() => isOverdue(this.task()));
}
