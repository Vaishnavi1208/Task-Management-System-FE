import { Component, computed, input } from '@angular/core';

import { PRIORITIES, TaskPriority } from './task.models';

@Component({
  selector: 'app-priority-icon',
  template: `<i
    class="bi priority-{{ info().css }} {{ info().icon }}"
    role="img"
    [attr.aria-label]="info().label + ' priority'"
    [title]="info().label + ' priority'"
  ></i>`,
})
export class PriorityIcon {
  readonly priority = input.required<TaskPriority>();
  protected readonly info = computed(() => PRIORITIES.find((p) => p.value === this.priority())!);
}
