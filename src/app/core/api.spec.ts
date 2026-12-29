import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { Api, errorMessage } from './api';
import { Task } from './models';

const failure = (status: number, error: unknown = null) => new HttpErrorResponse({ status, error });

describe('errorMessage', () => {
  it('says when the backend cannot be reached', () => {
    for (const status of [0, 502, 504]) {
      expect(errorMessage(failure(status))).toContain('cannot be reached');
    }
  });

  it('shows what the backend reports about a refused request, but no server internals', () => {
    expect(errorMessage(failure(409, { message: 'Username is already in use' }))).toBe(
      'Username is already in use',
    );
    expect(errorMessage(failure(500, { message: 'NullPointerException' }))).toBe(
      'The request failed (500).',
    );
  });
});

describe('Api', () => {
  let api: Api;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(Api);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('sends only the filters that are set', () => {
    api
      .searchTasks({ text: ' a&b ', assignee: 'none', status: null, due: 'week' }, 2, 50)
      .subscribe();
    const { params } = http.expectOne((request) => request.url.endsWith('/tasks')).request;
    expect(params.toString()).toBe('page=2&size=50&archived=true&q=a%26b&assigneeId=none&due=week');
  });

  it('collects current tasks from every page', () => {
    let ids: number[] = [];
    api.currentTasks().subscribe((tasks) => (ids = tasks.map((task) => task.taskId)));
    for (const page of [0, 1, 2]) {
      http
        .expectOne((request) => request.params.get('page') === String(page))
        .flush({ data: [{ taskId: page } as Task], page, size: 200, total: 401 });
    }
    expect(ids).toEqual([0, 1, 2]);
  });

  it('needs one request when everything fits on a page', () => {
    let count = -1;
    api.currentTasks().subscribe((tasks) => (count = tasks.length));
    http.expectOne(() => true).flush({ data: [], page: 0, size: 200, total: 0 });
    expect(count).toBe(0);
  });
});
