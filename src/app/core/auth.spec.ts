import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { Auth, authInterceptor } from './auth';

function tokenExpiring(inSeconds: number): string {
  return `header.${btoa(JSON.stringify({ exp: Date.now() / 1000 + inSeconds }))}.signature`;
}

function setUp(token?: string) {
  localStorage.clear();
  if (token) {
    const session = { token, user: { userId: 1, username: 'asha' } };
    localStorage.setItem('taskflow.session', JSON.stringify(session));
  }
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
    ],
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  return {
    auth: TestBed.inject(Auth),
    http: TestBed.inject(HttpClient),
    backend: TestBed.inject(HttpTestingController),
    navigate,
  };
}

describe('Auth', () => {
  it('restores a valid session and drops an expired or malformed one', () => {
    expect(setUp(tokenExpiring(60)).auth.user()?.username).toBe('asha');
    TestBed.resetTestingModule();
    expect(setUp(tokenExpiring(-60)).auth.user()).toBeNull();
    TestBed.resetTestingModule();
    expect(setUp('garbage').auth.user()).toBeNull();
  });

  it('stores the session after login', () => {
    const { auth, backend } = setUp();
    auth.login('asha', 'secret').subscribe();
    const request = backend.expectOne('/api/auth/login');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({ token: 'new', user: { userId: 1, username: 'asha' } });
    expect(auth.token()).toBe('new');
    expect(localStorage.getItem('taskflow.session')).toContain('new');
  });

  it('sends the token to the API only', () => {
    const token = tokenExpiring(60);
    const { http, backend } = setUp(token);
    http.get('/api/tasks').subscribe();
    http.get('https://other.example/data').subscribe();
    expect(backend.expectOne('/api/tasks').request.headers.get('Authorization')).toBe(
      `Bearer ${token}`,
    );
    expect(
      backend.expectOne('https://other.example/data').request.headers.has('Authorization'),
    ).toBe(false);
  });

  it('signs out when the API rejects the token', () => {
    const { auth, http, backend, navigate } = setUp(tokenExpiring(60));
    http.get('/api/tasks').subscribe({ error: () => undefined });
    backend.expectOne('/api/tasks').flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(auth.user()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], expect.anything());
  });
});
