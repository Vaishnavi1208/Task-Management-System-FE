import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Store } from '../workspace/store';
import { TaskDialog } from './task-dialog';
import { Task } from './task.models';

const task: Task = {
  taskId: 7,
  title: 'Fix the login page',
  description: null,
  status: 'OPEN',
  creatorId: 1,
  assigneeIds: [1],
  boardIds: [1],
  createdAt: '2026-06-01T09:00:00Z',
  dueDate: '2026-06-20',
  type: 'TASK',
  priority: 'MEDIUM',
  storyPoints: 5,
  labels: ['ui', 'old'],
};

describe('TaskDialog', () => {
  let fixture: ComponentFixture<TaskDialog>;
  let page: HTMLElement;
  let http: HttpTestingController;
  const close = vi.fn();

  beforeEach(async () => {
    close.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: DIALOG_DATA, useValue: { task } },
        { provide: DialogRef, useValue: { close } },
      ],
    });
    const store = TestBed.inject(Store);
    store.users.set([1, 2, 3].map((userId) => ({ userId, username: `user${userId}` })));
    store.backlogs.set([{ boardId: 1, name: 'Web' }]);
    store.tasks.set([task]);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TaskDialog);
    page = fixture.nativeElement;
    await fixture.whenStable();
  });

  const find = <T extends HTMLElement>(selector: string) => page.querySelector<T>(selector)!;
  const save = () => find<HTMLButtonElement>('button[type=submit]');

  /** What a browser does with text that it cannot read. */
  function typeUnreadable(field: HTMLInputElement, event: string): void {
    Object.defineProperty(field, 'validity', { value: { badInput: true }, configurable: true });
    field.value = '';
    field.dispatchEvent(new Event(event));
  }

  it('does not save story points or a date that the browser cannot read', async () => {
    for (const [selector, message] of [
      ['#task-points', 'whole number'],
      ['#task-due', 'complete date'],
    ]) {
      const field = find<HTMLInputElement>(selector);
      typeUnreadable(field, 'input');
      await fixture.whenStable();
      expect(save().disabled).toBe(true);
      expect(field.classList).toContain('is-invalid');
      expect(find(`${selector}-error`).textContent).toContain(message);

      Object.defineProperty(field, 'validity', { value: { badInput: false } });
      field.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      expect(save().disabled).toBe(false);
    }
  });

  it('notices half a date in a field whose value does not change', async () => {
    typeUnreadable(find('#task-due'), 'keyup');
    await fixture.whenStable();
    expect(find('#task-due').classList).toContain('is-invalid');
  });

  it('keeps the labels and assignees that a colleague changed meanwhile', async () => {
    find('[aria-label="Remove label old"]').click();
    const labels = find<HTMLInputElement>('#task-labels');
    labels.value = 'mine';
    labels.dispatchEvent(new Event('input'));
    find('#assignee-2').click();
    await fixture.whenStable();
    save().click();

    const url = (request: { url: string }) => request.url.endsWith('/tasks/7');
    http
      .expectOne((request) => request.method === 'GET' && url(request))
      .flush({ ...task, labels: ['old', 'ui', 'urgent'], assigneeIds: [1, 3] });
    await vi.waitFor(() => {
      const patch = http.expectOne((request) => request.method === 'PATCH' && url(request));
      expect(patch.request.body).toEqual({
        labels: ['ui', 'urgent', 'mine'],
        assigneeIds: [1, 3, 2],
      });
      patch.flush(task);
    });
    await vi.waitFor(() => expect(close).toHaveBeenCalled());
  });

  it('changes nothing when the latest task cannot be loaded', async () => {
    find('[aria-label="Remove label old"]').click();
    await fixture.whenStable();
    save().click();
    http
      .expectOne((request) => request.method === 'GET' && request.url.endsWith('/tasks/7'))
      .flush(null, { status: 500, statusText: 'Error' });
    await vi.waitFor(() => expect(save().disabled).toBe(false));
    http.expectNone((request) => request.method === 'PATCH');
    expect(close).not.toHaveBeenCalled();
  });
});
