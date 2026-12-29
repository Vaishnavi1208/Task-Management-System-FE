import { Component, computed, inject, model } from '@angular/core';

import { Store } from '../workspace/store';
import { DueFilter, NO_FILTER, TaskFilter, isFiltering } from './task-filter';
import { STATUSES, TaskStatus } from './task.models';

@Component({
  selector: 'app-filter-bar',
  template: `
    <div class="d-flex flex-wrap gap-2 mb-3" role="search" aria-label="Filter tasks">
      <input
        type="search"
        class="form-control form-control-sm"
        placeholder="Search tasks"
        aria-label="Search tasks"
        [value]="filter().text"
        (input)="patch({ text: $any($event.target).value })"
      />
      <select
        class="form-select form-select-sm"
        aria-label="Assignee"
        (change)="setAssignee($any($event.target).value)"
      >
        <option value="" [selected]="filter().assignee === null">Any assignee</option>
        <option value="none" [selected]="filter().assignee === 'none'">Unassigned</option>
        @for (user of store.users(); track user.userId) {
          <option [value]="user.userId" [selected]="filter().assignee === user.userId">
            {{ user.username }}
          </option>
        }
      </select>
      <select
        class="form-select form-select-sm"
        aria-label="Status"
        (change)="setStatus($any($event.target).value)"
      >
        <option value="" [selected]="!filter().status">Any status</option>
        @for (status of statuses; track status.value) {
          <option [value]="status.value" [selected]="filter().status === status.value">
            {{ status.label }}
          </option>
        }
      </select>
      <select
        class="form-select form-select-sm"
        aria-label="Due date"
        (change)="setDue($any($event.target).value)"
      >
        @for (option of dueOptions; track option.value) {
          <option [value]="option.value" [selected]="filter().due === option.value">
            {{ option.label }}
          </option>
        }
      </select>
      @if (active()) {
        <button type="button" class="btn btn-sm btn-link" (click)="clear()">Clear filters</button>
      }
    </div>
  `,
  styles: `
    .form-control,
    .form-select {
      width: 11rem;
    }
  `,
})
export class FilterBar {
  protected readonly store = inject(Store);
  readonly filter = model.required<TaskFilter>();
  protected readonly active = computed(() => isFiltering(this.filter()));
  protected readonly statuses = STATUSES;
  protected readonly dueOptions: { value: DueFilter; label: string }[] = [
    { value: '', label: 'Any due date' },
    { value: 'overdue', label: 'Overdue' },
    { value: 'week', label: 'Due in 7 days' },
    { value: 'none', label: 'No due date' },
  ];

  protected patch(changes: Partial<TaskFilter>): void {
    this.filter.update((filter) => ({ ...filter, ...changes }));
  }
  protected setAssignee(value: string): void {
    this.patch({ assignee: value === '' ? null : value === 'none' ? 'none' : Number(value) });
  }
  protected setStatus(value: string): void {
    this.patch({ status: (value || null) as TaskStatus | null });
  }
  protected setDue(value: string): void {
    this.patch({ due: value as DueFilter });
  }
  protected clear(): void {
    this.filter.set(NO_FILTER);
  }
}
