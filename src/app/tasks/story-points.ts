import { Component, input } from '@angular/core';

@Component({
  selector: 'app-story-points',
  template: `
    @if (points() !== null) {
      <span
        class="badge rounded-pill text-bg-secondary"
        role="img"
        [attr.aria-label]="text()"
        [title]="text()"
        >{{ points() }}</span
      >
    }
  `,
})
export class StoryPoints {
  readonly points = input.required<number | null>();
  protected text(): string {
    return `${this.points()} story ${this.points() === 1 ? 'point' : 'points'}`;
  }
}
