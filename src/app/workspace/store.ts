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
  /** Labels that were in use when the workspace was loaded. */
  private readonly loadedLabels = signal<string[]>([]);
  /** For suggestions and filters, in alphabetical order. */
  readonly labels = computed(() =>
    [...new Set([...this.loadedLabels(), ...this.tasks().flatMap((task) => task.labels)])].sort(),
  );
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
          labels: this.taskApi.labels(),
        }),
      );
      this.users.set(data.users);
      this.backlogs.set(data.backlogs.sort((a, b) => a.boardId - b.boardId));
      this.sprints.set(data.sprints.sort((a, b) => a.sprintId - b.sprintId));
      this.setTasks(data.tasks);
      this.summary.set(data.summary);
      this.loadedLabels.set(data.labels);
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
    this.loadedLabels.set([]);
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
    return this.tasks().find((task) => task.taskId === id) ?? (await this.latestTask(id));
  }

  /** Asks the backend, as a colleague may have changed the task meanwhile. */
  latestTask(id: number): Promise<Task> {
    return firstValueFrom(this.taskApi.get(id));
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

  /** A task that is planned into a sprint stays in its backlog. */
  moveToSprint(task: Task, sprintId: number): Promise<void> {
    const backlogIds = task.boardIds.filter((id) => !this.sprintsById().has(id));
    return this.updateTaskNow(task, { boardIds: [...backlogIds, sprintId] });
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

  /** Replaces every field, for the edit form. */
  async updateSprint(id: number, input: SprintInput): Promise<void> {
    this.replaceSprint(await firstValueFrom(this.sprintApi.update(id, input)));
  }

  /** Sends only what the start changes, to keep a colleague's edits to the rest. */
  async startSprint(id: number, dates: Partial<SprintInput>): Promise<void> {
    this.replaceSprint(
      await firstValueFrom(this.sprintApi.patch(id, { ...dates, status: 'ACTIVE' })),
    );
  }

  async reopenSprint(id: number): Promise<void> {
    this.replaceSprint(await firstValueFrom(this.sprintApi.patch(id, { status: 'ACTIVE' })));
    await this.reloadTasks();
  }

  /** Moves unfinished tasks to another sprint, or to the backlog, and closes the sprint. */
  async completeSprint(id: number, moveTo: number | null): Promise<void> {
    this.replaceSprint(await firstValueFrom(this.sprintApi.complete(id, moveTo)));
    await this.reloadTasks();
  }

  /** The sprint's tasks return to the backlog. */
  async deleteSprint(id: number): Promise<void> {
    await firstValueFrom(this.sprintApi.delete(id));
    this.sprints.update((sprints) => sprints.filter((sprint) => sprint.sprintId !== id));
    await this.reloadTasks();
  }

  /** Also picks up what colleagues have changed. */
  async reloadTasks(): Promise<void> {
    this.setTasks(await firstValueFrom(this.taskApi.current()));
    this.taskChanged();
  }

  /**
   * Whether the task belongs in its backlog's list. An open sprint shows its tasks itself, and
   * a completed one keeps those that are done.
   */
  isUnplanned(task: Task): boolean {
    return !task.boardIds.some((id) => {
      const sprint = this.sprintsById().get(id);
      return !!sprint && (sprint.status !== 'COMPLETED' || task.status === 'DONE');
    });
  }

  tasksIn(boardId: number): Task[] {
    return this.tasks().filter((task) => task.boardIds.includes(boardId));
  }

  private taskChanged(): void {
    this.taskChanges.update((count) => count + 1);
  }

  private replaceSprint(sprint: Sprint): void {
    this.sprints.update((sprints) =>
      sprints.map((s) => (s.sprintId === sprint.sprintId ? sprint : s)),
    );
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
