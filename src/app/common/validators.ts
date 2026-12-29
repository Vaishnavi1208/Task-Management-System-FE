import { AbstractControl } from '@angular/forms';

export function notBlank(control: AbstractControl<string>): { blank: true } | null {
  return control.value.trim() ? null : { blank: true };
}
