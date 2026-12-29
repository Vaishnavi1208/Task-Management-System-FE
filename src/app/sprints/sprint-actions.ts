import { Dialog } from '@angular/cdk/dialog';
import { Injectable, inject } from '@angular/core';

import { addDays, isoDate } from '../common/dates';
import { Dialogs } from '../common/dialogs';
import { Toasts } from '../common/toasts';
import { Store } from '../workspace/store';
import { SprintDialog } from './sprint-dialog';
import { Sprint } from './sprint.models';

const DEFAULT_SPRINT_DAYS = 14;

/** Sprint changes that the backlog and the board both offer. */
@Injectable({ providedIn: 'root' })
export class SprintActions {
  private readonly store = inject(Store);
  private readonly dialogs = inject(Dialogs);
  private readonly dialog = inject(Dialog);
  private readonly toasts = inject(Toasts);

  /** Opens the form for a new sprint when `sprint` is null. */
  edit(sprint: Sprint | null): void {
    this.dialog.open(SprintDialog, {
      data: sprint,
      width: '32rem',
      panelClass: 'app-dialog',
      ariaLabelledBy: 'sprint-title',
    });
  }

  /** Fills in missing dates: starts today and lasts two weeks. */
  async start(sprint: Sprint): Promise<void> {
    const startDate = sprint.startDate ?? isoDate(new Date());
    const dates = {
      ...(!sprint.startDate && { startDate }),
      ...(!sprint.endDate && { endDate: addDays(startDate, DEFAULT_SPRINT_DAYS) }),
    };
    await this.attempt(`${sprint.name} started`, () =>
      this.store.startSprint(sprint.sprintId, dates),
    );
  }

  async complete(sprint: Sprint): Promise<void> {
    if (!(await this.reloadTasks())) {
      return;
    }
    const open = this.store.tasksIn(sprint.sprintId).filter((task) => task.status !== 'DONE');
    const others = this.store.openSprints().filter((s) => s.sprintId !== sprint.sprintId);
    const answer = await this.dialogs.prompt({
      title: `Complete ${sprint.name}?`,
      message: open.length ? `${open.length} task(s) are not done yet.` : 'Every task is done.',
      confirmLabel: 'Complete sprint',
      choices: open.length
        ? {
            label: 'Move unfinished tasks to',
            options: [
              { value: 'backlog', label: 'Backlog' },
              ...others.map((s) => ({ value: String(s.sprintId), label: s.name })),
            ],
          }
        : undefined,
    });
    if (answer === undefined) {
      return;
    }
    const target = answer === '' || answer === 'backlog' ? null : Number(answer);
    await this.attempt(`${sprint.name} completed`, () =>
      this.store.completeSprint(sprint.sprintId, target),
    );
  }

  async reopen(sprint: Sprint): Promise<void> {
    await this.attempt(`${sprint.name} reopened`, () => this.store.reopenSprint(sprint.sprintId));
  }

  async remove(sprint: Sprint): Promise<void> {
    if (!(await this.reloadTasks())) {
      return;
    }
    const count = this.store.tasksIn(sprint.sprintId).length;
    const answer = await this.dialogs.prompt({
      title: `Delete ${sprint.name}?`,
      message: count
        ? `Its ${count} task(s) go back to the backlog. The sprint itself cannot be restored.`
        : 'This cannot be undone.',
      confirmLabel: 'Delete sprint',
      danger: true,
    });
    if (answer !== undefined) {
      await this.attempt(`${sprint.name} deleted`, () => this.store.deleteSprint(sprint.sprintId));
    }
  }

  /** The questions below name how many tasks there are, so count those of colleagues as well. */
  private async reloadTasks(): Promise<boolean> {
    try {
      await this.store.reloadTasks();
      return true;
    } catch (error) {
      this.toasts.error(error);
      return false;
    }
  }

  private async attempt(done: string, change: () => Promise<void>): Promise<void> {
    try {
      await change();
      this.toasts.success(done);
    } catch (error) {
      this.toasts.error(error);
    }
  }
}
