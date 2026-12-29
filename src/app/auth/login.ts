import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { errorMessage } from '../common/errors';
import { MAX_TEXT } from '../common/limits';
import { Theme } from '../common/theme';
import { notBlank } from '../common/validators';
import { Auth } from './auth';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  template: `
    <main class="min-vh-100 d-grid p-3" style="place-items: center">
      <div class="card shadow-sm w-100" style="max-width: 24rem">
        <form class="card-body p-4" [formGroup]="form" (ngSubmit)="submit()">
          <p class="fw-bold mb-1"><i class="bi bi-kanban" aria-hidden="true"></i> TaskFlow</p>
          <h1 class="fs-4 mb-4">{{ signingUp() ? 'Create your account' : 'Sign in' }}</h1>
          @if (error()) {
            <div class="alert alert-danger py-2" role="alert">{{ error() }}</div>
          }
          <div class="mb-3">
            <label class="form-label" for="username">Username</label>
            <input
              id="username"
              class="form-control"
              autocomplete="username"
              formControlName="username"
              [maxLength]="maxLength"
            />
          </div>
          <div class="mb-3">
            <label class="form-label" for="password">Password</label>
            <input
              id="password"
              type="password"
              class="form-control"
              formControlName="password"
              [attr.autocomplete]="signingUp() ? 'new-password' : 'current-password'"
              [attr.aria-describedby]="signingUp() ? 'password-help' : null"
            />
            @if (signingUp()) {
              <div class="form-text" id="password-help">At least 8 characters.</div>
            }
          </div>
          <button class="btn btn-primary w-100" [disabled]="busy()">
            {{ signingUp() ? 'Sign up' : 'Sign in' }}
          </button>
          <button type="button" class="btn btn-link w-100 mt-2" (click)="switchMode()">
            {{ signingUp() ? 'I already have an account' : 'Create an account' }}
          </button>
          <button type="button" class="btn btn-link btn-sm w-100" (click)="theme.toggle()">
            Use {{ theme.dark() ? 'light' : 'dark' }} mode
          </button>
        </form>
      </div>
    </main>
  `,
})
export class Login {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly theme = inject(Theme);
  protected readonly maxLength = MAX_TEXT;
  protected readonly signingUp = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected readonly form = inject(NonNullableFormBuilder).group({
    username: ['', notBlank],
    password: ['', Validators.required],
  });

  protected switchMode(): void {
    this.signingUp.update((signingUp) => !signingUp);
    this.error.set('');
  }

  protected async submit(): Promise<void> {
    const username = this.form.getRawValue().username.trim();
    const { password } = this.form.getRawValue();
    if (this.busy()) {
      return;
    }
    if (this.form.invalid) {
      this.error.set('Enter your username and password.');
      return;
    }
    if (this.signingUp() && password.length < 8) {
      this.error.set('Choose a password of at least 8 characters.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await firstValueFrom(
        this.signingUp()
          ? this.auth.signUp(username, password)
          : this.auth.login(username, password),
      );
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      // Only paths inside this app, never another site.
      await this.router.navigateByUrl(returnUrl && /^\/(?!\/)/.test(returnUrl) ? returnUrl : '/');
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
