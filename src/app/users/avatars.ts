import { Component, computed, inject, input } from '@angular/core';

import { Store } from '../workspace/store';

@Component({
  selector: 'app-avatars',
  template: `
    @for (person of people(); track person.id) {
      <span class="avatar" role="img" [title]="person.name" [attr.aria-label]="person.name">
        {{ person.initials }}
      </span>
    } @empty {
      <span class="avatar empty" role="img" title="Unassigned" aria-label="Unassigned">
        <i class="bi bi-person" aria-hidden="true"></i>
      </span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      padding-left: 0.375rem;
    }
    .avatar {
      display: inline-grid;
      place-items: center;
      width: 1.75rem;
      height: 1.75rem;
      margin-left: -0.375rem;
      border: 2px solid var(--app-card);
      border-radius: 50%;
      background: #44546f;
      color: #fff;
      font-size: 0.6875rem;
      font-weight: 600;
    }
    .empty {
      background: var(--bs-secondary-bg);
      color: var(--bs-secondary-color);
    }
  `,
})
export class Avatars {
  private readonly store = inject(Store);
  readonly userIds = input.required<readonly number[]>();
  protected readonly people = computed(() =>
    this.userIds().map((id) => {
      const name = this.store.userName(id);
      return { id, name, initials: name.slice(0, 2).toUpperCase() };
    }),
  );
}
