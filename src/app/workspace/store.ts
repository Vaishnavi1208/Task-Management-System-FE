import { Injectable, computed, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { EMPTY, catchError, debounceTime, filter, firstValueFrom, forkJoin, switchMap } from 'rxjs';

import { BacklogApi } from '../backlogs/backlog-api';
import { Backlog } from '../backlogs/backlog.models';
import { errorMessage } from '../common/errors';
import { SprintApi } from '../sprints/sprint-api';
import { Sprint, SprintInput } from '../sprints/sprint.models';
import { TaskApi } from '../tasks/task-api';
import { Task, TaskInput, TaskSummary } from '../tasks/task.models';
import { UserApi } from '../users/user-api';
import { User } from '../users/user.models';

const NO_TASKS: TaskSummary = { byStatus: {}, byBoard: {} };

/**
 * Client-side copy of the workspace. Pages read its signals, and change data through its methods,
 * which reject when the backend refuses the change.
 *
 * A task belongs to a backlog, and additionally to a sprint once it is planned.
 */
@Injectable({ providedIn: 'root' })
export class Store {
  private readonly userApi = inject(UserApi);
  private readonly backlogApi = inject(BacklogApi);
  private readonly sprintApi = inject(SprintApi);
  private readonly taskApi = inject(TaskApi);

  readonly users = signal<User[]>([]);
  readonly backlogs = signal<Backlog[]>([]);
  readonly sprints = signal<Sprint[]>([]);
  /** Without the finished tasks of completed sprints, of which there may be very many. */
  readonly tasks = signal<Task[]>([]);
  /** Counts all tasks, including those that `tasks` leaves out. */
  readonly summary = signal(NO_TASKS);
  /** Goes up with every change to a task, for pages that show their own selection of tasks. */
  readonly taskChanges = signal(0);
  readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly loadError = signal('');

  readonly usersById = computed(() => new Map(this.users().map((user) => [user.userId, user])));
  readonly sprintsById = computed(() => new Map(this.sprints().map((s) => [s.sprintId, s])));
  readonly backlogsById = computed(() => new Map(this.backlogs().map((b) => [b.boardId, b])));
  readonly openSprints = computed(() =>
    this.sprints()
      .filter((sprint) => sprint.status !== 'COMPLETED')
      .sort((a, b) => Number(b.status === 'ACTIVE') - Number(a.status === 'ACTIVE')),
  );

  constructor() {
    toObservable(this.taskChanges)
      .pipe(
        debounceTime(100),
        filter(() => this.state() === 'ready'),
        switchMap(() => this.taskApi.summary().pipe(catchError(() => EMPTY))),
      )
      .subscribe((summary) => this.summary.set(summary));
  }

  async load(): Promise<void> {
    if (this.state() !== 'ready') {
      this.state.set('loading');
    }
    try {
      const data = await firstValueFrom(
        forkJoin({
          users: this.userApi.all(),
          backlogs: this.backlogApi.all(),
          sprints: this.sprintApi.all(),
          tasks: this.taskApi.current(),
          summary: this.taskApi.summary(),
        }),
      );
      this.users.set(data.users);
      this.backlogs.set(data.backlogs.sort((a, b) => a.boardId - b.boardId));
      this.sprints.set(data.sprints.sort((a, b) => a.sprintId - b.sprintId));
      this.setTasks(data.tasks);
      this.summary.set(data.summary);
      this.state.set('ready');
    } catch (error) {
      this.loadError.set(errorMessage(error));
      this.state.set('error');
    }
  }

  reset(): void {
    this.users.set([]);
    this.backlogs.set([]);
    this.sprints.set([]);
    this.tasks.set([]);
    this.summary.set(NO_TASKS);
    this.state.set('idle');
  }

  sprintOf(task: Task): Sprint | undefined {
    return task.boardIds.map((id) => this.sprintsById().get(id)).find((sprint) => !!sprint);
  }

  backlogOf(task: Task): Backlog | undefined {
    return task.boardIds.map((id) => this.backlogsById().get(id)).find((backlog) => !!backlog);
  }

  userName(id: number): string {
    return this.usersById().get(id)?.username ?? 'Former user';
  }

  /** Also finds the tasks that `tasks` leaves out. */
  async findTask(id: number): Promise<Task> {
    return (
      this.tasks().find((task) => task.taskId === id) ??
      (await firstValueFrom(this.taskApi.get(id)))
    );
  }

  /** Asks the backend, as a colleague may have added tasks meanwhile. */
  async countTasksIn(boardId: number): Promise<number> {
    this.summary.set(await firstValueFrom(this.taskApi.summary()));
    return this.summary().byBoard[boardId] ?? 0;
  }

  async createTask(input: TaskInput): Promise<Task> {
    const task = await firstValueFrom(this.taskApi.create(input));
    this.replaceTask(task);
    this.taskChanged();
    return task;
  }

  async updateTask(id: number, changes: Partial<TaskInput>): Promise<Task> {
    const task = await firstValueFrom(this.taskApi.update(id, changes));
    this.replaceTask(task);
    this.taskChanged();
    return task;
  }

  /** Shows the change at once, and undoes it if the backend refuses it. */
  async updateTaskNow(task: Task, changes: Partial<TaskInput>): Promise<void> {
    this.replaceTask({ ...task, ...changes });
    try {
      await this.updateTask(task.taskId, changes);
    } catch (error) {
      this.replaceTask(task);
      throw error;
    }
  }

  async deleteTask(id: number): Promise<void> {
    await firstValueFrom(this.taskApi.delete(id));
    this.tasks.update((tasks) => tasks.filter((task) => task.taskId !== id));
    this.taskChanged();
  }

  moveToBacklog(task: Task, backlogId: number): Promise<void> {
    return this.updateTaskNow(task, { boardIds: [backlogId] });
  }

  /** Plans a task into a sprint, or takes it out of its sprint when `sprintId` is null. */
  async moveToSprint(task: Task, sprintId: number | null): Promise<void> {
    return this.updateTaskNow(task, { boardIds: this.boardIdsFor(task, sprintId) });
  }

  private boardIdsFor(task: Task, sprintId: number | null): number[] {
    const boardIds = task.boardIds.filter((id) => !this.sprintsById().has(id));
    if (sprintId !== null) {
      boardIds.push(sprintId);
    }
    if (boardIds.length === 0) {
      // A task that only ever was in a sprint needs a backlog to return to.
      const backlog = this.backlogs()[0];
      if (!backlog) {
        throw new Error('Create a backlog first');
      }
      boardIds.push(backlog.boardId);
    }
    return boardIds;
  }

  async createBacklog(name: string): Promise<void> {
    await firstValueFrom(this.backlogApi.create(name));
    const backlogs = await firstValueFrom(this.backlogApi.all());
    this.backlogs.set(backlogs.sort((a, b) => a.boardId - b.boardId));
  }

  async renameBacklog(id: number, name: string): Promise<void> {
    const renamed = await firstValueFrom(this.backlogApi.rename(id, name));
    this.backlogs.update((backlogs) => backlogs.map((b) => (b.boardId === id ? renamed : b)));
  }

  async deleteBacklog(id: number): Promise<void> {
    await firstValueFrom(this.backlogApi.delete(id));
    this.backlogs.update((backlogs) => backlogs.filter((backlog) => backlog.boardId !== id));
  }

  async createSprint(input: SprintInput): Promise<void> {
    const sprint = await firstValueFrom(this.sprintApi.create(input));
    this.sprints.update((sprints) => [...sprints, sprint]);
  }

  async updateSprint(id: number, input: SprintInput): Promise<void> {
    const reopened =
      this.sprintsById().get(id)?.status === 'COMPLETED' && input.status !== 'COMPLETED';
    const updated = await firstValueFrom(this.sprintApi.update(id, input));
    this.sprints.update((sprints) => sprints.map((s) => (s.sprintId === id ? updated : s)));
    if (reopened) {
      this.setTasks(await firstValueFrom(this.taskApi.current()));
    }
  }

  /** Moves unfinished tasks to another sprint, or to the backlog, then closes the sprint. */
  async completeSprint(sprint: Sprint, moveTo: number | null): Promise<void> {
    await this.moveAll(
      this.tasksIn(sprint.sprintId).filter((task) => task.status !== 'DONE'),
      moveTo,
    );
    const { sprintId, ...input } = sprint;
    await this.updateSprint(sprintId, { ...input, status: 'COMPLETED' });
  }

  /** Returns the sprint's tasks to the backlog first, so that none is left without a board. */
  async deleteSprint(id: number): Promise<void> {
    await this.moveAll(this.tasksIn(id), null);
    await firstValueFrom(this.sprintApi.delete(id));
    this.sprints.update((sprints) => sprints.filter((sprint) => sprint.sprintId !== id));
  }

  tasksIn(boardId: number): Task[] {
    return this.tasks().filter((task) => task.boardIds.includes(boardId));
  }

  private async moveAll(tasks: Task[], sprintId: number | null): Promise<void> {
    for (const task of tasks) {
      await this.moveToSprint(task, sprintId);
    }
  }

  private taskChanged(): void {
    this.taskChanges.update((count) => count + 1);
  }

  /** Adds the task if it is not there yet. */
  private replaceTask(task: Task): void {
    this.setTasks([...this.tasks(), task]);
  }

  /** Of tasks with the same ID, the last one counts. */
  private setTasks(tasks: Task[]): void {
    const byId = new Map(tasks.map((task) => [task.taskId, task]));
    this.tasks.set([...byId.values()].sort((a, b) => a.taskId - b.taskId));
  }
}
