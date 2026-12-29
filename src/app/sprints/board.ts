import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Toasts } from '../common/toasts';
import { DueDate } from '../tasks/due-date';
import { FilterBar } from '../tasks/filter-bar';
import { Labels } from '../tasks/labels';
import { PriorityIcon } from '../tasks/priority-icon';
import { NO_FILTER, matches } from '../tasks/task-filter';
import { StoryPoints } from '../tasks/story-points';
import { STATUSES, Task, TaskStatus, totalPoints } from '../tasks/task.models';
import { TypeIcon } from '../tasks/type-icon';
import { Avatars } from '../users/avatars';
import { Store } from '../workspace/store';
import { SprintActions } from './sprint-actions';

@Component({
  selector: 'app-board-page',
  imports: [
    CdkDrag,
    CdkDropList,
    CdkDropListGroup,
    DatePipe,
    RouterLink,
    Avatars,
    DueDate,
    FilterBar,
    Labels,
    PriorityIcon,
    StoryPoints,
    TypeIcon,
  ],
  templateUrl: './board.html',
  styleUrl: './board.scss',
})
export class BoardPage {
  protected readonly store = inject(Store);
  protected readonly actions = inject(SprintActions);
  private readonly toasts = inject(Toasts);
  protected readonly filter = signal(NO_FILTER);

  protected readonly active = computed(() =>
    this.store.sprints().filter((sprint) => sprint.status === 'ACTIVE'),
  );
  private readonly selectedId = signal<number | null>(null);
  protected readonly sprint = computed(
    () => this.active().find((s) => s.sprintId === this.selectedId()) ?? this.active()[0] ?? null,
  );

  protected readonly columns = computed(() => {
    const sprint = this.sprint();
    const tasks = sprint
      ? this.store.tasksIn(sprint.sprintId).filter((task) => matches(task, this.filter()))
      : [];
    return STATUSES.map((status) => {
      const inColumn = tasks.filter((task) => task.status === status.value);
      return { ...status, tasks: inColumn, points: totalPoints(inColumn) };
    });
  });

  protected select(id: string): void {
    this.selectedId.set(Number(id));
  }

  protected async drop(event: CdkDragDrop<TaskStatus, TaskStatus, Task>): Promise<void> {
    const status = event.container.data;
    if (event.item.data.status === status) {
      return;
    }
    try {
      await this.store.updateTaskNow(event.item.data, { status });
    } catch (error) {
      this.toasts.error(error);
    }
  }
}
