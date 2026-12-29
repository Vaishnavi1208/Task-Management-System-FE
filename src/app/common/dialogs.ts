import { Dialog } from '@angular/cdk/dialog';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { PromptData, PromptDialog } from './prompt-dialog';

@Injectable({ providedIn: 'root' })
export class Dialogs {
  private readonly dialog = inject(Dialog);

  prompt(data: PromptData): Promise<string | undefined> {
    const ref = this.dialog.open<string, PromptData>(PromptDialog, {
      data,
      width: '28rem',
      panelClass: 'app-dialog',
      ariaLabelledBy: 'prompt-title',
    });
    return firstValueFrom(ref.closed);
  }

  closeAll(): void {
    this.dialog.closeAll();
  }
}
