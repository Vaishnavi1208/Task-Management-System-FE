import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Auth } from '../core/auth';
import { NO_FILTER, isOverdue, matches } from '../core/filter';
import { STATUSES } from '../core/models';
import { Store } from '../core/store';
import { DueDate } from '../shared/due-date';
import { StatusBadge } from '../shared/status-badge';

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, RouterLink, DueDate, StatusBadge],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  protected readonly store = inject(Store);
  protected readonly auth = inject(Auth);

  /** The user's unfinished tasks, soonest due date first and undated ones last. */
  protected readonly mine = computed(() => {
    const userId = this.auth.user()?.userId ?? 0;
    const due = (date: string | null) => (date ? new Date(date).getTime() : Infinity);
    return this.store
      .tasks()
      .filter((task) => task.status !== 'DONE' && task.assigneeIds.includes(userId))
      .sort((a, b) =>
        due(a.dueDate) < due(b.dueDate) ? -1 : due(a.dueDate) > due(b.dueDate) ? 1 : 0,
      );
  });

  protected readonly tiles = computed(() => {
    const mine = this.mine();
    return [
      { label: 'My open tasks', value: mine.length },
      { label: 'My overdue tasks', value: mine.filter((task) => isOverdue(task)).length },
      {
        label: 'Due in the next 7 days',
        value: mine.filter((task) => matches(task, { ...NO_FILTER, due: 'week' })).length,
      },
      { label: 'Active sprints', value: this.sprints().length },
    ];
  });

  protected readonly sprints = computed(() =>
    this.store
      .sprints()
      .filter((sprint) => sprint.status === 'ACTIVE')
      .map((sprint) => {
        const tasks = this.store.tasksIn(sprint.sprintId);
        const done = tasks.filter((task) => task.status === 'DONE').length;
        const percent = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
        return { sprint, done, total: tasks.length, percent };
      }),
  );

  protected readonly byStatus = computed(() => {
    const counts = STATUSES.map((status) => ({
      ...status,
      count: this.store.summary().byStatus[status.value] ?? 0,
    }));
    const max = Math.max(1, ...counts.map((entry) => entry.count));
    return counts.map((entry) => ({ ...entry, width: (entry.count / max) * 100 }));
  });
}
