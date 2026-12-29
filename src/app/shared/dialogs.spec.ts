import { Dialog } from '@angular/cdk/dialog';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';

import { Dialogs } from './dialogs';

describe('Dialogs', () => {
  it('shows one task dialog at a time and can open another after it closed', async () => {
    const closed = new Subject<undefined>();
    const close = vi.fn();
    const open = vi.fn(() => ({ closed, componentInstance: { close } }));
    TestBed.configureTestingModule({
      providers: [{ provide: Dialog, useValue: { open, closeAll: vi.fn() } }],
    });
    const dialogs = TestBed.inject(Dialogs);

    const first = dialogs.createTask();
    await dialogs.createTask();
    expect(open).toHaveBeenCalledTimes(1);

    dialogs.closeTask();
    expect(close).toHaveBeenCalledTimes(1);
    closed.next(undefined);
    await first;

    void dialogs.createTask();
    expect(open).toHaveBeenCalledTimes(2);
  });
});
