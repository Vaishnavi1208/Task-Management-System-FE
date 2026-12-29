import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { NO_FILTER, isFiltering, matches } from '../core/filter';
import { Backlog, MAX_TEXT, Sprint, Task } from '../core/models';
import { Store } from '../core/store';
import { Toasts } from '../core/toasts';
import { Avatars } from '../shared/avatars';
import { Dialogs } from '../shared/dialogs';
import { DueDate } from '../shared/due-date';
import { FilterBar } from '../shared/filter-bar';
import { StatusBadge } from '../shared/status-badge';
import { SprintActions } from './sprint-actions';

interface Section {
  key: string;
  name: string;
  sprint: Sprint | null;
  backlog: Backlog | null;
  tasks: Task[];
  total: number;
}

@Component({
  selector: 'app-backlog-page',
  imports: [
    CdkDrag,
    CdkDropList,
    CdkDropListGroup,
    DatePipe,
    RouterLink,
    Avatars,
    DueDate,
    FilterBar,
    StatusBadge,
  ],
  templateUrl: './backlog.html',
  styleUrl: './backlog.scss',
})
export class BacklogPage {
  protected readonly store = inject(Store);
  protected readonly dialogs = inject(Dialogs);
  protected readonly actions = inject(SprintActions);
  private readonly toasts = inject(Toasts);
  protected readonly maxLength = MAX_TEXT;
  protected readonly filter = signal(NO_FILTER);
  protected readonly filtering = computed(() => isFiltering(this.filter()));

  protected readonly sections = computed<Section[]>(() => [
    ...this.store
      .openSprints()
      .map((sprint) =>
        this.section(`s${sprint.sprintId}`, sprint.name, sprint, null, (task) =>
          task.boardIds.includes(sprint.sprintId),
        ),
      ),
    ...this.store
      .backlogs()
      .map((backlog) =>
        this.section(
          `b${backlog.boardId}`,
          backlog.name,
          null,
          backlog,
          (task) => task.boardIds.includes(backlog.boardId) && !this.store.sprintOf(task),
        ),
      ),
  ]);

  protected readonly completed = computed(() =>
    this.store.sprints().filter((sprint) => sprint.status === 'COMPLETED'),
  );

  protected async drop(event: CdkDragDrop<Section, Section, Task>): Promise<void> {
    if (event.container === event.previousContainer) {
      return;
    }
    const target = event.container.data;
    try {
      await (target.sprint
        ? this.store.moveToSprint(event.item.data, target.sprint.sprintId)
        : this.store.moveToBacklog(event.item.data, target.backlog!.boardId));
    } catch (error) {
      this.toasts.error(error);
    }
  }

  protected async quickAdd(event: Event, section: Section, field: HTMLInputElement): Promise<void> {
    event.preventDefault();
    const title = field.value.trim();
    if (!title || field.disabled) {
      return;
    }
    const backlogId = section.backlog?.boardId ?? this.store.backlogs()[0]?.boardId;
    const boardIds = [backlogId, section.sprint?.sprintId].filter((id) => id !== undefined);
    field.disabled = true;
    try {
      await this.store.createTask({
        title,
        description: null,
        status: 'NEW',
        assigneeIds: [],
        boardIds,
        dueDate: null,
      });
      field.value = '';
    } catch (error) {
      this.toasts.error(error);
    } finally {
      field.disabled = false;
      field.focus();
    }
  }

  protected async createBacklog(): Promise<void> {
    const name = await this.dialogs.prompt({
      title: 'Create backlog',
      confirmLabel: 'Create backlog',
      input: { label: 'Name', value: '' },
    });
    if (name) {
      await this.attempt(() => this.store.createBacklog(name));
    }
  }

  protected async renameBacklog(backlog: Backlog): Promise<void> {
    const name = await this.dialogs.prompt({
      title: 'Rename backlog',
      confirmLabel: 'Rename',
      input: { label: 'Name', value: backlog.name },
    });
    if (name && name !== backlog.name) {
      await this.attempt(() => this.store.renameBacklog(backlog.boardId, name));
    }
  }

  protected async deleteBacklog(backlog: Backlog): Promise<void> {
    let count: number;
    try {
      count = await this.store.countTasksIn(backlog.boardId);
    } catch (error) {
      this.toasts.error(error);
      return;
    }
    if (count > 0) {
      this.toasts.error(
        new Error(
          `"${backlog.name}" still has ${count} task(s), including planned and finished ones. ` +
            'Move or delete them first.',
        ),
      );
      return;
    }
    const confirmed = await this.dialogs.prompt({
      title: `Delete "${backlog.name}"?`,
      message: 'This cannot be undone.',
      confirmLabel: 'Delete backlog',
      danger: true,
    });
    if (confirmed !== undefined) {
      await this.attempt(() => this.store.deleteBacklog(backlog.boardId));
    }
  }

  private async attempt(change: () => Promise<void>): Promise<void> {
    try {
      await change();
    } catch (error) {
      this.toasts.error(error);
    }
  }

  private section(
    key: string,
    name: string,
    sprint: Sprint | null,
    backlog: Backlog | null,
    contains: (task: Task) => boolean,
  ): Section {
    const all = this.store.tasks().filter(contains);
    const tasks = all.filter((task) => matches(task, this.filter()));
    return { key, name, sprint, backlog, tasks, total: all.length };
  }
}
