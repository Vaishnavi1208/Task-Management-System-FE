import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { App } from './app';
import { Toasts } from './common/toasts';

describe('App', () => {
  it('shows toasts and dismisses them', async () => {
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(App);
    TestBed.inject(Toasts).success('Saved');
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.toast-body')?.textContent).toContain('Saved');

    element.querySelector<HTMLButtonElement>('.btn-close')!.click();
    await fixture.whenStable();
    expect(element.querySelector('.toast')).toBeNull();
  });
});
