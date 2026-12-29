import { Component, computed, input } from '@angular/core';

import { STATUSES, TaskStatus } from '../core/models';

@Component({
  selector: 'app-status-badge',
  template: `<span class="status status-{{ info().css }}">{{ info().label }}</span>`,
})
export class StatusBadge {
  readonly status = input.required<TaskStatus>();
  protected readonly info = computed(() => STATUSES.find((s) => s.value === this.status())!);
}
