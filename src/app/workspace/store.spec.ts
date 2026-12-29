import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { BacklogApi } from '../backlogs/backlog-api';
import { SprintApi } from '../sprints/sprint-api';
import { Sprint } from '../sprints/sprint.models';
import { TaskApi } from '../tasks/task-api';
import { Task, TaskInput } from '../tasks/task.models';
import { UserApi } from '../users/user-api';
import { Store } from './store';

const sprint = (sprintId: number, status: Sprint['status']): Sprint => ({
  sprintId,
  name: `Sprint ${sprintId}`,
  goal: null,
  startDate: null,
  endDate: null,
  status,
});
const task = (taskId: number, status: Task['status'], boardIds: number[]): Task => ({
  taskId,
  title: `Task ${taskId}`,
  description: null,
  status,
  creatorId: 1,
  assigneeIds: [],
  boardIds,
  createdAt: '2026-06-01T09:00:00',
  dueDate: null,
  type: 'TASK',
  priority: 'MEDIUM',
  storyPoints: null,
  labels: [],
});

describe('Store', () => {
  let store: Store;
  let saved: Task[];
  const taskApi = {
    update: vi.fn(),
    current: vi.fn(),
    get: vi.fn(),
    summary: vi.fn(() => of({ byStatus: {}, byBoard: { 1: 3 } })),
  };
  const sprintApi = { patch: vi.fn(), complete: vi.fn() };

  beforeEach(() => {
    saved = [task(1, 'DONE', [1, 10]), task(2, 'OPEN', [2, 10]), task(3, 'NEW', [10])];
    taskApi.update.mockReset().mockImplementation((id: number, changes: Partial<TaskInput>) => {
      saved = saved.map((t) => (t.taskId === id ? { ...t, ...changes } : t));
      return of(saved.find((t) => t.taskId === id)!);
    });
    TestBed.configureTestingModule({
      providers: [
        { provide: TaskApi, useValue: taskApi },
        { provide: SprintApi, useValue: sprintApi },
        { provide: UserApi, useValue: {} },
        { provide: BacklogApi, useValue: {} },
      ],
    });
    store = TestBed.inject(Store);
    store.backlogs.set([
      { boardId: 1, name: 'Web' },
      { boardId: 2, name: 'Mobile' },
    ]);
    store.sprints.set([sprint(10, 'ACTIVE'), sprint(11, 'PLANNED')]);
    store.tasks.set(saved);
  });

  it('keeps the backlog of a task that moves between sprints', async () => {
    await store.moveToSprint(store.tasks()[1], 11);
    expect(store.tasks()[1].boardIds).toEqual([2, 11]);
  });

  it('completes a sprint and shows where the backend moved its tasks', async () => {
    const moved = [task(1, 'DONE', [1, 10]), task(2, 'OPEN', [2, 11])];
    sprintApi.complete.mockReturnValue(of(sprint(10, 'COMPLETED')));
    taskApi.current.mockReturnValue(of(moved));

    await store.completeSprint(10, 11);
    expect(sprintApi.complete).toHaveBeenCalledWith(10, 11);
    expect(store.sprints()[0].status).toBe('COMPLETED');
    expect(store.tasks()).toEqual(moved);
  });

  it('changes nothing when the backend refuses to complete a sprint', async () => {
    sprintApi.complete.mockReturnValue(throwError(() => new Error('offline')));
    await expect(store.completeSprint(10, null)).rejects.toThrow('offline');
    expect(store.sprints()[0].status).toBe('ACTIVE');
    expect(store.tasks()).toEqual(saved);
  });

  it('starts and reopens a sprint without sending fields a colleague may have edited', async () => {
    const edited = { ...sprint(11, 'ACTIVE'), goal: 'Edited by a colleague' };
    sprintApi.patch.mockReturnValue(of(edited));
    taskApi.current.mockReturnValue(of(saved));

    await store.startSprint(11, { startDate: '2026-06-01' });
    expect(sprintApi.patch).toHaveBeenLastCalledWith(11, {
      startDate: '2026-06-01',
      status: 'ACTIVE',
    });
    await store.reopenSprint(11);
    expect(sprintApi.patch).toHaveBeenLastCalledWith(11, { status: 'ACTIVE' });
    expect(store.sprints()[1]).toEqual(edited);
  });

  it('shows unfinished tasks of a completed sprint in the backlog again', () => {
    store.sprints.set([sprint(10, 'ACTIVE'), sprint(12, 'COMPLETED')]);
    expect(store.isUnplanned(task(5, 'OPEN', [1]))).toBe(true);
    expect(store.isUnplanned(task(5, 'OPEN', [1, 10]))).toBe(false);
    expect(store.isUnplanned(task(5, 'OPEN', [1, 12]))).toBe(true);
    expect(store.isUnplanned(task(5, 'DONE', [1, 12]))).toBe(false);
  });

  it('finds a task it has not loaded, and keeps it once it is changed', async () => {
    const archived = task(4, 'DONE', [1, 12]);
    taskApi.get.mockReturnValue(of(archived));
    expect(await store.findTask(4)).toEqual(archived);
    expect(store.tasks()).toHaveLength(3);

    saved.push(archived);
    await store.updateTask(4, { status: 'OPEN' });
    expect(store.tasks().map((t) => [t.taskId, t.status])).toContainEqual([4, 'OPEN']);
  });

  it('counts the tasks of a board including those it has not loaded', async () => {
    expect(await store.countTasksIn(1)).toBe(3);
    expect(await store.countTasksIn(2)).toBe(0);
  });

  it('undoes an optimistic change that the backend refuses', async () => {
    taskApi.update.mockReturnValue(throwError(() => new Error('refused')));
    const change = store.updateTaskNow(store.tasks()[1], { status: 'DONE' });
    expect(store.tasks()[1].status).toBe('DONE');
    await expect(change).rejects.toThrow('refused');
    expect(store.tasks()[1].status).toBe('OPEN');
  });
});
