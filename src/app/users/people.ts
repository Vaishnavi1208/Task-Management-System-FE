import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { Auth } from '../auth/auth';
import { Dialogs } from '../common/dialogs';
import { MAX_TEXT } from '../common/limits';
import { Toasts } from '../common/toasts';
import { Store } from '../workspace/store';
import { Avatars } from './avatars';
import { UserApi } from './user-api';

const MIN_PASSWORD = 8;

@Component({
  selector: 'app-people-page',
  imports: [Avatars],
  templateUrl: './people.html',
})
export class PeoplePage {
  protected readonly store = inject(Store);
  protected readonly auth = inject(Auth);
  private readonly api = inject(UserApi);
  private readonly dialogs = inject(Dialogs);
  private readonly router = inject(Router);
  private readonly toasts = inject(Toasts);
  protected readonly maxLength = MAX_TEXT;
  protected readonly minPassword = MIN_PASSWORD;
  protected readonly busy = signal(false);

  protected readonly people = computed(() =>
    this.store.users().map((user) => ({
      ...user,
      open: this.store
        .tasks()
        .filter((task) => task.status !== 'DONE' && task.assigneeIds.includes(user.userId)).length,
    })),
  );

  protected async add(event: Event, form: HTMLFormElement): Promise<void> {
    event.preventDefault();
    const { username, password } = this.read(form);
    await this.run(async () => {
      const user = await firstValueFrom(this.api.create(username, password));
      this.store.users.update((users) => [...users, user]);
      this.toasts.success(`${user.username} can now sign in`);
      form.reset();
    });
  }

  protected async saveAccount(event: Event, form: HTMLFormElement): Promise<void> {
    event.preventDefault();
    const me = this.auth.user()!;
    const { username, password } = this.read(form);
    const changes = {
      ...(username !== me.username && { username }),
      ...(password && { password }),
    };
    if (Object.keys(changes).length === 0) {
      return;
    }
    await this.run(async () => {
      const user = await firstValueFrom(this.api.update(me.userId, changes));
      if (password) {
        // The backend ended this session along with all others.
        await firstValueFrom(this.auth.login(user.username, password));
      } else {
        this.auth.setUser(user);
      }
      this.store.users.update((users) => users.map((u) => (u.userId === user.userId ? user : u)));
      this.toasts.success('Account saved');
    });
  }

  protected async deactivate(): Promise<void> {
    const answer = await this.dialogs.prompt({
      title: 'Deactivate your account?',
      message:
        'You are signed out and cannot sign in again. Your tasks and comments stay. ' +
        'The username cannot be reused.',
      confirmLabel: 'Deactivate account',
      danger: true,
    });
    if (answer === undefined) {
      return;
    }
    await this.run(async () => {
      await firstValueFrom(this.api.delete(this.auth.user()!.userId));
      this.auth.clear();
      await this.router.navigate(['/login']);
    });
  }

  private read(form: HTMLFormElement): { username: string; password: string } {
    const data = new FormData(form);
    return {
      username: String(data.get('username')).trim(),
      password: String(data.get('password')),
    };
  }

  private async run(change: () => Promise<void>): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    try {
      await change();
    } catch (error) {
      this.toasts.error(error);
    } finally {
      this.busy.set(false);
    }
  }
}
