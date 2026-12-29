import { Component, computed, inject, model } from '@angular/core';

import { Store } from '../workspace/store';
import { DueFilter, NO_FILTER, TaskFilter, isFiltering } from './task-filter';
import { PRIORITIES, STATUSES, TYPES, TaskPriority, TaskStatus, TaskType } from './task.models';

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
        aria-label="Type"
        (change)="setType($any($event.target).value)"
      >
        <option value="" [selected]="!filter().type">Any type</option>
        @for (type of types; track type.value) {
          <option [value]="type.value" [selected]="filter().type === type.value">
            {{ type.label }}
          </option>
        }
      </select>
      <select
        class="form-select form-select-sm"
        aria-label="Priority"
        (change)="setPriority($any($event.target).value)"
      >
        <option value="" [selected]="!filter().priority">Any priority</option>
        @for (priority of priorities; track priority.value) {
          <option [value]="priority.value" [selected]="filter().priority === priority.value">
            {{ priority.label }}
          </option>
        }
      </select>
      @if (labels().length) {
        <select
          class="form-select form-select-sm"
          aria-label="Label"
          (change)="patch({ label: $any($event.target).value || null })"
        >
          <option value="" [selected]="!filter().label">Any label</option>
          @for (label of labels(); track label) {
            <option [value]="label" [selected]="filter().label === label">{{ label }}</option>
          }
        </select>
      }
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
    @media (max-width: 575.98px) {
      .form-control,
      .form-select {
        width: calc(50% - 0.25rem);
      }
    }
  `,
})
export class FilterBar {
  protected readonly store = inject(Store);
  readonly filter = model.required<TaskFilter>();
  protected readonly active = computed(() => isFiltering(this.filter()));
  protected readonly statuses = STATUSES;
  protected readonly types = TYPES;
  protected readonly priorities = PRIORITIES;
  /** Keeps the chosen label, even when no task has it any longer. */
  protected readonly labels = computed(() => {
    const chosen = this.filter().label;
    const labels = this.store.labels();
    return chosen && !labels.includes(chosen) ? [...labels, chosen] : labels;
  });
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
  protected setType(value: string): void {
    this.patch({ type: (value || null) as TaskType | null });
  }
  protected setPriority(value: string): void {
    this.patch({ priority: (value || null) as TaskPriority | null });
  }
  protected setDue(value: string): void {
    this.patch({ due: value as DueFilter });
  }
  protected clear(): void {
    this.filter.set(NO_FILTER);
  }
}
