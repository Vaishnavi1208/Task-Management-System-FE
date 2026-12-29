import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Observable, catchError, switchMap, tap, throwError } from 'rxjs';

import { environment } from '../../environments/environment';
import { UserApi } from '../users/user-api';
import { User } from '../users/user.models';
import { AuthApi, LoginResponse } from './auth-api';

const STORAGE_KEY = 'taskflow.session';

@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly api = inject(AuthApi);
  private readonly users = inject(UserApi);
  private readonly session = signal<LoginResponse | null>(readSession());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly token = computed(() => this.session()?.token ?? null);

  login(username: string, password: string): Observable<LoginResponse> {
    return this.api.login(username, password).pipe(tap((session) => this.store(session)));
  }

  signUp(username: string, password: string): Observable<LoginResponse> {
    return this.users
      .create(username, password)
      .pipe(switchMap(() => this.login(username, password)));
  }

  setUser(user: User): void {
    const session = this.session();
    if (session) {
      this.store({ ...session, user });
    }
  }

  clear(): void {
    localStorage.removeItem(STORAGE_KEY);
    this.session.set(null);
  }

  private store(session: LoginResponse): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    this.session.set(session);
  }
}

/** Reads the stored session, ignoring one that is malformed or whose token has expired. */
function readSession(): LoginResponse | null {
  try {
    const session = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as LoginResponse | null;
    if (!session?.token || !session.user) {
      return null;
    }
    const payload = session.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(payload)) as { exp: number };
    return exp * 1000 > Date.now() ? session : null;
  } catch {
    return null;
  }
}

/** Adds the token to API calls, and returns to the login page when the API rejects it. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(Auth);
  const router = inject(Router);
  const token = auth.token();
  if (!token || !request.url.startsWith(environment.apiUrl)) {
    return next(request);
  }
  return next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && auth.token() === token) {
        auth.clear();
        void router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
      }
      return throwError(() => error);
    }),
  );
};

export const signedInGuard: CanActivateFn = (_route, state) =>
  inject(Auth).user()
    ? true
    : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });

export const signedOutGuard: CanActivateFn = () =>
  inject(Auth).user() ? inject(Router).createUrlTree(['/']) : true;
