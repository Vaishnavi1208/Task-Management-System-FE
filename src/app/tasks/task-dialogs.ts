import { Dialog, DialogRef } from '@angular/cdk/dialog';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { TaskDialog, TaskDialogData } from './task-dialog';
import { Task } from './task.models';

@Injectable({ providedIn: 'root' })
export class TaskDialogs {
  private readonly dialog = inject(Dialog);
  private taskRef: DialogRef<unknown, TaskDialog> | null = null;

  /** Resolves once the dialog is closed. */
  async edit(task: Task): Promise<void> {
    await this.open({ task });
  }

  async create(): Promise<void> {
    await this.open({ task: null });
  }

  /** Closes the task dialog, which first asks about unsaved changes. */
  close(): void {
    this.taskRef?.componentInstance?.close();
  }

  /** Shows one task at a time: a second dialog would hide the first one and its changes. */
  private async open(data: TaskDialogData): Promise<void> {
    if (this.taskRef) {
      return;
    }
    const ref = this.dialog.open<unknown, TaskDialogData, TaskDialog>(TaskDialog, {
      data,
      width: data.task ? '62rem' : '46rem',
      panelClass: 'app-dialog',
      ariaLabelledBy: 'task-title',
      // The dialog itself decides, because it may hold unsaved changes.
      disableClose: true,
      closeOnNavigation: false,
    });
    this.taskRef = ref;
    await firstValueFrom(ref.closed);
    this.taskRef = null;
  }
}
