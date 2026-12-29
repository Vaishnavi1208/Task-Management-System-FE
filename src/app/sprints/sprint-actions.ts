import { Dialog } from '@angular/cdk/dialog';
import { Injectable, inject } from '@angular/core';

import { Dialogs } from '../common/dialogs';
import { Toasts } from '../common/toasts';
import { Store } from '../workspace/store';
import { SprintDialog } from './sprint-dialog';
import { Sprint } from './sprint.models';

const DEFAULT_SPRINT_DAYS = 14;

function isoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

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
    const { sprintId, ...input } = sprint;
    const startDate = sprint.startDate ?? isoDate(new Date());
    let endDate = sprint.endDate;
    if (!endDate) {
      const end = new Date(`${startDate}T00:00:00`);
      end.setDate(end.getDate() + DEFAULT_SPRINT_DAYS);
      endDate = isoDate(end);
    }
    await this.attempt(`${sprint.name} started`, () =>
      this.store.updateSprint(sprintId, { ...input, startDate, endDate, status: 'ACTIVE' }),
    );
  }

  async complete(sprint: Sprint): Promise<void> {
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
    await this.attempt(`${sprint.name} completed`, () => this.store.completeSprint(sprint, target));
  }

  async reopen(sprint: Sprint): Promise<void> {
    const { sprintId, ...input } = sprint;
    await this.attempt(`${sprint.name} reopened`, () =>
      this.store.updateSprint(sprintId, { ...input, status: 'ACTIVE' }),
    );
  }

  async remove(sprint: Sprint): Promise<void> {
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

  private async attempt(done: string, change: () => Promise<void>): Promise<void> {
    try {
      await change();
      this.toasts.success(done);
    } catch (error) {
      this.toasts.error(error);
    }
  }
}
