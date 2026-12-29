import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, of, switchMap } from 'rxjs';

import { environment } from '../../environments/environment';
import { DataList } from '../common/data-list';
import { isoDate } from '../common/dates';
import { NO_FILTER, TaskFilter } from './task-filter';
import { Task, TaskInput, TaskPage, TaskSummary } from './task.models';

/** The most tasks the backend returns at once. */
const MAX_PAGE_SIZE = 200;

/** Endpoints for tasks. */
@Injectable({ providedIn: 'root' })
export class TaskApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/tasks`;

  search(filter: TaskFilter, page: number, size: number, archived = true): Observable<TaskPage> {
    const params = {
      page,
      size,
      archived,
      ...(filter.text.trim() && { q: filter.text.trim() }),
      ...(filter.assignee !== null && { assigneeId: filter.assignee }),
      ...(filter.status && { status: filter.status }),
      ...(filter.type && { type: filter.type }),
      ...(filter.priority && { priority: filter.priority }),
      ...(filter.label && { label: filter.label }),
      ...(filter.due && { due: filter.due, today: isoDate(new Date()) }),
    };
    return this.http.get<TaskPage>(this.url, { params });
  }
  /** Every task to plan or work on: all but the finished ones of completed sprints. */
  current(): Observable<Task[]> {
    const load = (page: number) => this.search(NO_FILTER, page, MAX_PAGE_SIZE, false);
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
  get(id: number): Observable<Task> {
    return this.http.get<Task>(`${this.url}/${id}`);
  }
  /** Every label in use. */
  labels(): Observable<string[]> {
    return this.http
      .get<DataList<string>>(`${this.url}/labels`)
      .pipe(map((response) => response.data));
  }
  summary(): Observable<TaskSummary> {
    return this.http.get<TaskSummary>(`${this.url}/summary`);
  }
  create(task: TaskInput): Observable<Task> {
    return this.http.post<Task>(this.url, task);
  }
  update(id: number, changes: Partial<TaskInput>): Observable<Task> {
    return this.http.patch<Task>(`${this.url}/${id}`, changes);
  }
  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
