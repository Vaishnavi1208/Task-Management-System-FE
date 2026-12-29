import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { TaskApi } from './task-api';
import { NO_FILTER } from './task-filter';
import { Task } from './task.models';

describe('TaskApi', () => {
  let api: TaskApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(TaskApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('sends only the filters that are set', () => {
    api
      .search({ ...NO_FILTER, text: ' a&b ', assignee: 'none', due: 'week', label: 'ui' }, 2, 50)
      .subscribe();
    const { params } = http.expectOne((request) => request.url.endsWith('/tasks')).request;
    expect(params.get('today')).toMatch(/^\d{4}-\d\d-\d\d$/);
    expect(params.delete('today').toString()).toBe(
      'page=2&size=50&archived=true&q=a%26b&assigneeId=none&label=ui&due=week',
    );
  });

  it('collects current tasks from every page', () => {
    let ids: number[] = [];
    api.current().subscribe((tasks) => (ids = tasks.map((task) => task.taskId)));
    for (const page of [0, 1, 2]) {
      http
        .expectOne((request) => request.params.get('page') === String(page))
        .flush({ data: [{ taskId: page } as Task], page, size: 200, total: 401 });
    }
    expect(ids).toEqual([0, 1, 2]);
  });

  it('needs one request when everything fits on a page', () => {
    let count = -1;
    api.current().subscribe((tasks) => (count = tasks.length));
    http.expectOne(() => true).flush({ data: [], page: 0, size: 200, total: 0 });
    expect(count).toBe(0);
  });
});
