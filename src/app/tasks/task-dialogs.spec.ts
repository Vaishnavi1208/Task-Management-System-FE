import { Dialog } from '@angular/cdk/dialog';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';

import { TaskDialogs } from './task-dialogs';

describe('TaskDialogs', () => {
  it('shows one task dialog at a time and can open another after it closed', async () => {
    const closed = new Subject<undefined>();
    const close = vi.fn();
    const open = vi.fn(() => ({ closed, componentInstance: { close } }));
    TestBed.configureTestingModule({
      providers: [{ provide: Dialog, useValue: { open } }],
    });
    const dialogs = TestBed.inject(TaskDialogs);

    const first = dialogs.create();
    await dialogs.create();
    expect(open).toHaveBeenCalledTimes(1);

    dialogs.close();
    expect(close).toHaveBeenCalledTimes(1);
    closed.next(undefined);
    await first;

    void dialogs.create();
    expect(open).toHaveBeenCalledTimes(2);
  });
});
