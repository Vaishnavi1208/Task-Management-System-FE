import { Component, computed, input } from '@angular/core';

import { TYPES, TaskType } from './task.models';

@Component({
  selector: 'app-type-icon',
  template: `<i
    class="bi type-{{ info().css }} {{ info().icon }}"
    role="img"
    [attr.aria-label]="info().label"
    [title]="info().label"
  ></i>`,
})
export class TypeIcon {
  readonly type = input.required<TaskType>();
  protected readonly info = computed(() => TYPES.find((t) => t.value === this.type())!);
}
