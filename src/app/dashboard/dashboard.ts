import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Auth } from '../auth/auth';
import { DueDate } from '../tasks/due-date';
import { PriorityIcon } from '../tasks/priority-icon';
import { StatusBadge } from '../tasks/status-badge';
import { NO_FILTER, isOverdue, matches } from '../tasks/task-filter';
import { PRIORITIES, STATUSES, Task } from '../tasks/task.models';
import { TypeIcon } from '../tasks/type-icon';
import { Store } from '../workspace/store';

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, RouterLink, DueDate, PriorityIcon, StatusBadge, TypeIcon],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  protected readonly store = inject(Store);
  protected readonly auth = inject(Auth);

  /** The user's unfinished tasks by due date, undated ones last, and then by priority. */
  protected readonly mine = computed(() => {
    const userId = this.auth.user()?.userId ?? 0;
    const order = (task: Task) =>
      (task.dueDate ?? '9999') + PRIORITIES.findIndex((p) => p.value === task.priority);
    return this.store
      .tasks()
      .filter((task) => task.status !== 'DONE' && task.assigneeIds.includes(userId))
      .sort((a, b) => order(a).localeCompare(order(b)));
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
