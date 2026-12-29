import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Auth } from '../auth/auth';
import { errorMessage } from '../common/errors';
import { Toasts } from '../common/toasts';
import { Avatars } from '../users/avatars';
import { Store } from '../workspace/store';
import { CommentApi } from './comment-api';
import { Comment, MAX_COMMENT } from './comment.models';

/** The one comment that is being replied to, edited or about to be deleted. */
interface Action {
  kind: 'reply' | 'edit' | 'delete';
  commentId: number;
}

@Component({
  selector: 'app-comments',
  imports: [DatePipe, NgTemplateOutlet, Avatars],
  templateUrl: './comments.html',
})
export class Comments implements OnInit {
  readonly taskId = input.required<number>();

  private readonly api = inject(CommentApi);
  private readonly toasts = inject(Toasts);
  protected readonly auth = inject(Auth);
  protected readonly store = inject(Store);
  protected readonly maxLength = MAX_COMMENT;

  protected readonly comments = signal<Comment[] | null>(null);
  protected readonly loadError = signal('');
  protected readonly action = signal<Action | null>(null);
  protected readonly busy = signal(false);

  ngOnInit(): void {
    void this.load();
  }

  protected is(kind: Action['kind'], comment: Comment): boolean {
    const action = this.action();
    return action?.kind === kind && action.commentId === comment.commentId;
  }

  /** The backend keeps a comment that someone else has replied to. */
  protected canDelete(comment: Comment): boolean {
    const onlyMine = (c: Comment): boolean =>
      c.authorId === comment.authorId && c.replies.every(onlyMine);
    return onlyMine(comment);
  }

  protected start(kind: Action['kind'], comment: Comment): void {
    this.action.set({ kind, commentId: comment.commentId });
  }

  protected async add(field: HTMLTextAreaElement, parentId?: number): Promise<void> {
    const content = field.value.trim();
    if (
      content &&
      (await this.run(() => firstValueFrom(this.api.create(this.taskId(), content, parentId))))
    ) {
      field.value = '';
    }
  }

  protected async edit(comment: Comment, field: HTMLTextAreaElement): Promise<void> {
    const content = field.value.trim();
    if (content) {
      await this.run(() => firstValueFrom(this.api.update(comment.commentId, content)));
    }
  }

  protected async remove(comment: Comment): Promise<void> {
    await this.run(() => firstValueFrom(this.api.delete(comment.commentId)));
  }

  /** Reloads afterwards: replies are nested, and colleagues may have commented meanwhile. */
  private async run(change: () => Promise<unknown>): Promise<boolean> {
    if (this.busy()) {
      return false;
    }
    this.busy.set(true);
    try {
      await change();
      this.action.set(null);
      await this.load();
      return true;
    } catch (error) {
      this.toasts.error(error);
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  private async load(): Promise<void> {
    try {
      this.comments.set(await firstValueFrom(this.api.ofTask(this.taskId())));
      this.loadError.set('');
    } catch (error) {
      this.loadError.set(errorMessage(error));
    }
  }
}
