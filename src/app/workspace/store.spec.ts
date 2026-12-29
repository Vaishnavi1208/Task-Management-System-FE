import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { BacklogApi } from '../backlogs/backlog-api';
import { SprintApi } from '../sprints/sprint-api';
import { Sprint, SprintInput } from '../sprints/sprint.models';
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
  const sprintApi = { update: vi.fn(), delete: vi.fn() };

  beforeEach(() => {
    saved = [task(1, 'DONE', [1, 10]), task(2, 'OPEN', [2, 10]), task(3, 'NEW', [10])];
    taskApi.update.mockReset().mockImplementation((id: number, changes: Partial<TaskInput>) => {
      saved = saved.map((t) => (t.taskId === id ? { ...t, ...changes } : t));
      return of(saved.find((t) => t.taskId === id)!);
    });
    sprintApi.update
      .mockReset()
      .mockImplementation((sprintId: number, input: SprintInput) => of({ sprintId, ...input }));
    sprintApi.delete.mockReset().mockReturnValue(of(undefined));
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

  const boards = () => store.tasks().map((t) => t.boardIds);

  it('keeps the backlog of a task that moves between sprints', async () => {
    await store.moveToSprint(store.tasks()[1], 11);
    expect(store.tasks()[1].boardIds).toEqual([2, 11]);
  });

  it('completes a sprint, moving only unfinished tasks', async () => {
    await store.completeSprint(store.sprints()[0], 11);
    expect(boards()).toEqual([[1, 10], [2, 11], [11]]);
    expect(store.sprints()[0].status).toBe('COMPLETED');
  });

  it('leaves no task without a board when a sprint is deleted', async () => {
    await store.deleteSprint(10);
    expect(boards()).toEqual([[1], [2], [1]]);
    expect(store.sprints().map((s) => s.sprintId)).toEqual([11]);
  });

  it('keeps the sprint when moving its tasks fails', async () => {
    taskApi.update.mockReturnValue(throwError(() => new Error('offline')));
    await expect(store.deleteSprint(10)).rejects.toThrow('offline');
    expect(sprintApi.delete).not.toHaveBeenCalled();
  });

  it('loads the finished tasks of a sprint that is reopened', async () => {
    const { sprintId, ...input } = sprint(12, 'COMPLETED');
    store.sprints.update((sprints) => [...sprints, { sprintId, ...input }]);
    const finished = task(4, 'DONE', [1, 12]);
    taskApi.current.mockReturnValue(of([...saved, finished]));

    await store.updateSprint(12, { ...input, status: 'ACTIVE' });
    expect(store.tasksIn(12)).toEqual([finished]);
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
