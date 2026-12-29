import { Dialog, DialogRef } from '@angular/cdk/dialog';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Sprint, Task } from '../core/models';
import { PromptData, PromptDialog } from './prompt-dialog';
import { SprintDialog } from './sprint-dialog';
import { TaskDialog, TaskDialogData } from './task-dialog';

@Injectable({ providedIn: 'root' })
export class Dialogs {
  private readonly dialog = inject(Dialog);
  private taskRef: DialogRef<unknown, TaskDialog> | null = null;

  prompt(data: PromptData): Promise<string | undefined> {
    const ref = this.dialog.open<string, PromptData>(PromptDialog, {
      data,
      width: '28rem',
      panelClass: 'app-dialog',
      ariaLabelledBy: 'prompt-title',
    });
    return firstValueFrom(ref.closed);
  }

  sprint(sprint: Sprint | null): void {
    this.dialog.open(SprintDialog, {
      data: sprint,
      width: '32rem',
      panelClass: 'app-dialog',
      ariaLabelledBy: 'sprint-title',
    });
  }

  /** Resolves once the dialog is closed. */
  async editTask(task: Task): Promise<void> {
    await this.task({ task });
  }

  async createTask(): Promise<void> {
    await this.task({ task: null });
  }

  /** Closes the task dialog, which first asks about unsaved changes. */
  closeTask(): void {
    this.taskRef?.componentInstance?.close();
  }

  closeAll(): void {
    this.dialog.closeAll();
  }

  /** Shows one task at a time: a second dialog would hide the first one and its changes. */
  private async task(data: TaskDialogData): Promise<void> {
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
