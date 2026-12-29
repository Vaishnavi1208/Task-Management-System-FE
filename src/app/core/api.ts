import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, of, switchMap } from 'rxjs';

import { environment } from '../../environments/environment';
import { NO_FILTER, TaskFilter } from './filter';
import {
  Backlog,
  Comment,
  Sprint,
  SprintInput,
  Task,
  TaskInput,
  TaskPage,
  TaskSummary,
  User,
} from './models';

export interface LoginResponse {
  token: string;
  user: User;
}

interface DataList<T> {
  data: T[];
}

/** The most tasks the backend returns at once. */
const MAX_PAGE_SIZE = 200;

/** The backend's endpoints the app uses. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl;

  login(username: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.url}/auth/login`, { username, password });
  }

  users(): Observable<User[]> {
    return this.list<User>('users');
  }
  createUser(username: string, password: string): Observable<User> {
    return this.http.post<User>(`${this.url}/users`, { username, password });
  }
  updateUser(id: number, changes: { username?: string; password?: string }): Observable<User> {
    return this.http.patch<User>(`${this.url}/users/${id}`, changes);
  }
  deleteUser(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/users/${id}`);
  }

  backlogs(): Observable<Backlog[]> {
    return this.list<Backlog>('backlogs');
  }
  createBacklog(name: string): Observable<string> {
    // Answers with a plain sentence instead of the created backlog.
    return this.http.post(`${this.url}/backlogs`, { name }, { responseType: 'text' });
  }
  renameBacklog(id: number, name: string): Observable<Backlog> {
    return this.http.put<Backlog>(`${this.url}/backlogs/${id}`, { name });
  }
  deleteBacklog(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/backlogs/${id}`);
  }

  sprints(): Observable<Sprint[]> {
    return this.list<Sprint>('sprints');
  }
  createSprint(sprint: SprintInput): Observable<Sprint> {
    return this.http.post<Sprint>(`${this.url}/sprints`, sprint);
  }
  /** PUT, because the backend's PATCH cannot clear a goal or a date. */
  updateSprint(id: number, sprint: SprintInput): Observable<Sprint> {
    return this.http.put<Sprint>(`${this.url}/sprints/${id}`, sprint);
  }
  deleteSprint(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/sprints/${id}`);
  }

  searchTasks(
    filter: TaskFilter,
    page: number,
    size: number,
    archived = true,
  ): Observable<TaskPage> {
    const params = {
      page,
      size,
      archived,
      ...(filter.text.trim() && { q: filter.text.trim() }),
      ...(filter.assignee !== null && { assigneeId: filter.assignee }),
      ...(filter.status && { status: filter.status }),
      ...(filter.due && { due: filter.due }),
    };
    return this.http.get<TaskPage>(`${this.url}/tasks`, { params });
  }
  /** Every task to plan or work on: all but the finished ones of completed sprints. */
  currentTasks(): Observable<Task[]> {
    const load = (page: number) => this.searchTasks(NO_FILTER, page, MAX_PAGE_SIZE, false);
    return load(0).pipe(
      switchMap((first) => {
        const others = Math.max(0, Math.ceil(first.total / MAX_PAGE_SIZE) - 1);
        return others === 0
          ? of([first])
          : forkJoin(Array.from({ length: others }, (_, i) => load(i + 1))).pipe(
              map((pages) => [first, ...pages]),
            );
      }),
      map((pages) => pages.flatMap((page) => page.data)),
    );
  }
  task(id: number): Observable<Task> {
    return this.http.get<Task>(`${this.url}/tasks/${id}`);
  }
  taskSummary(): Observable<TaskSummary> {
    return this.http.get<TaskSummary>(`${this.url}/tasks/summary`);
  }
  createTask(task: TaskInput): Observable<Task> {
    return this.http.post<Task>(`${this.url}/tasks`, task);
  }
  updateTask(id: number, changes: Partial<TaskInput>): Observable<Task> {
    return this.http.patch<Task>(`${this.url}/tasks/${id}`, changes);
  }
  deleteTask(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/tasks/${id}`);
  }

  comments(taskId: number): Observable<Comment[]> {
    return this.http
      .get<DataList<Comment>>(`${this.url}/comments`, { params: { taskId } })
      .pipe(map((response) => response.data));
  }
  createComment(taskId: number, content: string, parentCommentId?: number): Observable<Comment> {
    return this.http.post<Comment>(`${this.url}/comments`, { taskId, content, parentCommentId });
  }
  updateComment(id: number, content: string): Observable<Comment> {
    return this.http.patch<Comment>(`${this.url}/comments/${id}`, { content });
  }
  deleteComment(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/comments/${id}`);
  }

  private list<T>(path: string): Observable<T[]> {
    return this.http.get<DataList<T>>(`${this.url}/${path}`).pipe(map((response) => response.data));
  }
}

/** A message that can be shown to the user for any failed request. */
export function errorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0 || (error.status >= 502 && error.status <= 504)) {
      return 'The server cannot be reached. Is the backend running?';
    }
    const message = (error.error as { message?: unknown } | null)?.message;
    if (error.status < 500 && typeof message === 'string') {
      return message;
    }
    return `The request failed (${error.status}).`;
  }
  return error instanceof Error ? error.message : 'Something went wrong.';
}
