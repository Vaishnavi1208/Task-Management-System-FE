import { Directive, ElementRef, inject } from '@angular/core';
import { NG_VALIDATORS, ValidationErrors, Validator } from '@angular/forms';

/**
 * Makes a field invalid while the browser cannot read what was typed, such as "3-5" or half a
 * date. The browser reports such text as an empty value, which would erase the saved one.
 */
@Directive({
  selector: 'input[type=number][formControlName], input[type=date][formControlName]',
  providers: [{ provide: NG_VALIDATORS, useExisting: UnreadableInput, multi: true }],
  // Half a date in an empty field does not change its value, so nothing else would check it.
  host: { '(keyup)': 'check()', '(blur)': 'check()' },
})
export class UnreadableInput implements Validator {
  private readonly input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  protected check: () => void = () => undefined;

  validate(): ValidationErrors | null {
    return this.input.validity.badInput ? { unreadable: true } : null;
  }

  registerOnValidatorChange(check: () => void): void {
    this.check = check;
  }
}
