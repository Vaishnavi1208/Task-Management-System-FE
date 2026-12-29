import { Component, OnDestroy, computed, effect, inject, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';

import { Auth } from '../auth/auth';
import { Dialogs } from '../common/dialogs';
import { Theme } from '../common/theme';
import { Toasts } from '../common/toasts';
import { TaskDialogs } from '../tasks/task-dialogs';
import { Store } from '../workspace/store';

/** The frame around every page after signing in: header, navigation and the open task. */
@Component({
  selector: 'app-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './layout.html',
  styleUrl: './layout.scss',
})
export class Layout implements OnDestroy {
  protected readonly auth = inject(Auth);
  protected readonly store = inject(Store);
  protected readonly theme = inject(Theme);
  protected readonly taskDialogs = inject(TaskDialogs);
  private readonly dialogs = inject(Dialogs);
  private readonly toasts = inject(Toasts);
  private readonly router = inject(Router);
  private readonly query = toSignal(inject(ActivatedRoute).queryParamMap);

  protected readonly links = [
    { path: '/dashboard', label: 'Dashboard', icon: 'bi-speedometer2' },
    { path: '/backlog', label: 'Backlog', icon: 'bi-list-task' },
    { path: '/board', label: 'Board', icon: 'bi-kanban' },
    { path: '/tasks', label: 'All tasks', icon: 'bi-search' },
    { path: '/people', label: 'People', icon: 'bi-people' },
  ];

  /** The task named by the `task` query parameter, which makes an open task linkable. */
  private readonly linkedTaskId = computed(() => Number(this.query()?.get('task')) || null);

  constructor() {
    void this.store.load();
    effect(() => {
      const id = this.linkedTaskId();
      if (this.store.state() !== 'ready') {
        return;
      }
      // Without a task in the URL, for example after going back, its dialog closes as well.
      untracked(() => (id === null ? this.taskDialogs.close() : void this.openTask(id)));
    });
  }

  ngOnDestroy(): void {
    this.dialogs.closeAll();
    this.store.reset();
  }

  protected search(event: Event, text: string): void {
    event.preventDefault();
    void this.router.navigate(['/tasks'], { queryParams: { q: text.trim() || null } });
  }

  protected signOut(): void {
    this.auth.clear();
    void this.router.navigate(['/login']);
  }

  private async openTask(id: number): Promise<void> {
    try {
      const task = await this.store.findTask(id);
      if (this.linkedTaskId() === id) {
        await this.taskDialogs.edit(task);
      }
    } catch (error) {
      this.toasts.error(error);
    }
    // The user may have gone to another task meanwhile, or signed out.
    if (this.linkedTaskId() === id && this.auth.user()) {
      await this.router.navigate([], {
        queryParams: { task: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }
  }
}
