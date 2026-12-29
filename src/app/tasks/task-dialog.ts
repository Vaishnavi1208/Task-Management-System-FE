import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';

import { Comments } from '../comments/comments';
import { MAX_TEXT } from '../common/limits';
import { Toasts } from '../common/toasts';
import { notBlank } from '../common/validators';
import { Store } from '../workspace/store';
import { MAX_DESCRIPTION, STATUSES, Task, TaskInput, TaskStatus } from './task.models';

export interface TaskDialogData {
  /** Null to create a task. */
  task: Task | null;
}

@Component({
  selector: 'app-task-dialog',
  imports: [ReactiveFormsModule, DatePipe, DecimalPipe, Comments],
  templateUrl: './task-dialog.html',
  host: { '(document:keydown.escape)': 'close()' },
})
export class TaskDialog {
  protected readonly task = inject<TaskDialogData>(DIALOG_DATA).task;
  private readonly ref = inject<DialogRef<void>>(DialogRef);
  protected readonly store = inject(Store);
  private readonly toasts = inject(Toasts);
  protected readonly statuses = STATUSES;
  protected readonly maxLength = MAX_TEXT;
  protected readonly maxDescription = MAX_DESCRIPTION;
  protected readonly saving = signal(false);
  /** Which question replaces the dialog's buttons. */
  protected readonly asking = signal<'delete' | 'discard' | null>(null);

  private readonly currentSprint = this.task ? this.store.sprintOf(this.task) : undefined;
  /** Open sprints, plus the task's own sprint when that is already completed. */
  protected readonly sprints = computed(() => {
    const open = this.store.openSprints();
    const current = this.currentSprint;
    return current && !open.some((s) => s.sprintId === current.sprintId)
      ? [...open, current]
      : open;
  });

  protected readonly form = inject(NonNullableFormBuilder).group({
    title: [this.task?.title ?? '', notBlank],
    description: [this.task?.description ?? ''],
    status: [this.task?.status ?? ('NEW' as TaskStatus)],
    backlogId: [this.initialBacklogId()],
    sprintId: [this.currentSprint?.sprintId ?? 0],
    assigneeIds: [this.task?.assigneeIds ?? []],
    dueDate: [this.task?.dueDate?.slice(0, 10) ?? ''],
  });

  protected toggleAssignee(userId: number): void {
    const control = this.form.controls.assigneeIds;
    const ids = control.value;
    control.setValue(ids.includes(userId) ? ids.filter((id) => id !== userId) : [...ids, userId]);
    control.markAsDirty();
  }

  protected async save(): Promise<void> {
    if (this.form.invalid || this.saving()) {
      return;
    }
    const value = this.form.getRawValue();
    const boardIds = [value.backlogId, value.sprintId].filter((id) => id !== 0);
    if (boardIds.length === 0) {
      this.toasts.error(new Error('Choose a backlog or a sprint for this task.'));
      return;
    }
    const all: TaskInput = {
      title: value.title.trim(),
      description: value.description.trim() || null,
      status: value.status,
      // Deactivated users cannot be sent back, the backend no longer accepts them.
      assigneeIds: value.assigneeIds.filter((id) => this.store.usersById().has(id)),
      boardIds,
      dueDate: value.dueDate ? `${value.dueDate}T23:59:59` : null,
    };
    this.saving.set(true);
    try {
      if (this.task) {
        await this.store.updateTask(this.task.taskId, this.changesOf(all));
        this.toasts.success(`Task #${this.task.taskId} saved`);
      } else {
        const created = await this.store.createTask(all);
        this.toasts.success(`Task #${created.taskId} created`);
      }
      this.ref.close();
    } catch (error) {
      this.toasts.error(error);
      this.saving.set(false);
    }
  }

  protected async remove(task: Task): Promise<void> {
    this.saving.set(true);
    try {
      await this.store.deleteTask(task.taskId);
      this.toasts.success(`Task #${task.taskId} deleted`);
      this.ref.close();
    } catch (error) {
      this.toasts.error(error);
      this.saving.set(false);
    }
  }

  close(): void {
    if (this.form.dirty && this.asking() !== 'discard') {
      this.asking.set('discard');
    } else {
      this.discard();
    }
  }

  protected discard(): void {
    this.ref.close();
  }

  /** Only the edited fields, so that a colleague's change to another field survives. */
  private changesOf(all: TaskInput): Partial<TaskInput> {
    const c = this.form.controls;
    return {
      ...(c.title.dirty && { title: all.title }),
      ...(c.description.dirty && { description: all.description }),
      ...(c.status.dirty && { status: all.status }),
      ...(c.assigneeIds.dirty && { assigneeIds: all.assigneeIds }),
      ...((c.backlogId.dirty || c.sprintId.dirty) && { boardIds: all.boardIds }),
      ...(c.dueDate.dirty && { dueDate: all.dueDate }),
    };
  }

  private initialBacklogId(): number {
    const backlog = this.task ? this.store.backlogOf(this.task) : this.store.backlogs()[0];
    return backlog?.boardId ?? 0;
  }
}
