import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EMPTY, catchError, debounceTime, map, switchMap } from 'rxjs';

import { errorMessage } from '../common/errors';
import { Avatars } from '../users/avatars';
import { Store } from '../workspace/store';
import { DueDate } from './due-date';
import { FilterBar } from './filter-bar';
import { Labels } from './labels';
import { PriorityIcon } from './priority-icon';
import { StatusBadge } from './status-badge';
import { StoryPoints } from './story-points';
import { TaskApi } from './task-api';
import { NO_FILTER, TaskFilter, isFiltering } from './task-filter';
import { TaskPage } from './task.models';
import { TypeIcon } from './type-icon';

const PAGE_SIZE = 50;

@Component({
  selector: 'app-task-list-page',
  imports: [
    RouterLink,
    Avatars,
    DueDate,
    FilterBar,
    Labels,
    PriorityIcon,
    StatusBadge,
    StoryPoints,
    TypeIcon,
  ],
  template: `
    <div class="page">
      <h1 class="fs-4 mb-3">All tasks</h1>
      <app-filter-bar [(filter)]="filter" />
      <p class="small text-body-secondary" role="status">
        @if (result(); as result) {
          @if (result.total > pageSize) {
            {{ first() }}–{{ first() + result.data.length - 1 }} of
          }
          {{ result.total }} {{ result.total === 1 ? 'task' : 'tasks' }}
        } @else if (!error()) {
          Loading
        }
      </p>
      @if (error()) {
        <div class="alert alert-danger d-flex align-items-center gap-3" role="alert">
          <span class="me-auto">The tasks did not load. {{ error() }}</span>
          <button type="button" class="btn btn-danger btn-sm" (click)="retry()">Try again</button>
        </div>
      }
      <div class="table-responsive">
        <table class="table table-hover align-middle">
          <thead>
            <tr>
              <th scope="col">Key</th>
              <th scope="col">Title</th>
              <th scope="col">Status</th>
              <th scope="col">Priority</th>
              <th scope="col">Points</th>
              <th scope="col">Assignees</th>
              <th scope="col">Due</th>
              <th scope="col">Sprint</th>
              <th scope="col">Backlog</th>
            </tr>
          </thead>
          <tbody>
            @for (task of result()?.data; track task.taskId) {
              <tr>
                <td class="task-key"><app-type-icon [type]="task.type" /> #{{ task.taskId }}</td>
                <td class="text-break">
                  <a
                    [routerLink]="[]"
                    [queryParams]="{ task: task.taskId }"
                    queryParamsHandling="merge"
                    >{{ task.title || 'Untitled task' }}</a
                  >
                  <app-labels class="mt-1" [labels]="task.labels" />
                </td>
                <td><app-status-badge [status]="task.status" /></td>
                <td><app-priority-icon [priority]="task.priority" /></td>
                <td><app-story-points [points]="task.storyPoints" /></td>
                <td><app-avatars [userIds]="task.assigneeIds" /></td>
                <td><app-due-date [task]="task" /></td>
                <td>{{ store.sprintOf(task)?.name }}</td>
                <td>{{ store.backlogOf(task)?.name }}</td>
              </tr>
            }
            @if (result()?.total === 0) {
              <tr>
                <td colspan="9" class="text-center text-body-secondary py-4">
                  {{ filtering() ? 'No tasks match the filters.' : 'No tasks yet.' }}
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      @if (pages() > 1) {
        <nav class="d-flex align-items-center gap-3" aria-label="Pages">
          <button
            type="button"
            class="btn btn-sm btn-outline-secondary"
            [disabled]="page() === 0"
            (click)="page.set(page() - 1)"
          >
            Previous
          </button>
          <span class="small">Page {{ page() + 1 }} of {{ pages() }}</span>
          <button
            type="button"
            class="btn btn-sm btn-outline-secondary"
            [disabled]="page() + 1 >= pages()"
            (click)="page.set(page() + 1)"
          >
            Next
          </button>
        </nav>
      }
    </div>
  `,
})
export class TaskListPage {
  protected readonly store = inject(Store);
  private readonly api = inject(TaskApi);
  protected readonly pageSize = PAGE_SIZE;
  private readonly searched = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(map((params) => params.get('q') ?? '')),
    { initialValue: '' },
  );
  /** Starts from the search in the header, and can be refined on the page. */
  protected readonly filter = linkedSignal<TaskFilter>(() => ({
    ...NO_FILTER,
    text: this.searched(),
  }));
  protected readonly filtering = computed(() => isFiltering(this.filter()));
  /** Goes back to the first page when the filter changes. */
  protected readonly page = linkedSignal({ source: this.filter, computation: () => 0 });
  protected readonly result = signal<TaskPage | null>(null);
  protected readonly error = signal('');
  private readonly attempt = signal(0);

  protected readonly pages = computed(() => Math.ceil((this.result()?.total ?? 0) / PAGE_SIZE));
  protected readonly first = computed(() => (this.result()?.page ?? 0) * PAGE_SIZE + 1);

  constructor() {
    const request = computed(() => ({
      filter: this.filter(),
      page: this.page(),
      attempt: this.attempt(),
      changes: this.store.taskChanges(),
    }));
    toObservable(request)
      .pipe(
        debounceTime(150),
        switchMap(({ filter, page }) =>
          this.api.search(filter, page, PAGE_SIZE).pipe(
            catchError((error: unknown) => {
              this.error.set(errorMessage(error));
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.error.set('');
        if (result.data.length === 0 && result.total > 0) {
          // The last task of the last page is gone.
          this.page.set(Math.ceil(result.total / PAGE_SIZE) - 1);
        } else {
          this.result.set(result);
        }
      });
  }

  protected retry(): void {
    this.attempt.update((count) => count + 1);
  }
}
