import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '../../environments/environment';
import { DataList } from '../common/data-list';
import { Sprint, SprintInput } from './sprint.models';

/** Endpoints for sprints. */
@Injectable({ providedIn: 'root' })
export class SprintApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/sprints`;

  all(): Observable<Sprint[]> {
    return this.http.get<DataList<Sprint>>(this.url).pipe(map((response) => response.data));
  }
  create(sprint: SprintInput): Observable<Sprint> {
    return this.http.post<Sprint>(this.url, sprint);
  }
  /** Replaces every field: PATCH cannot clear a goal or a date. */
  update(id: number, sprint: SprintInput): Observable<Sprint> {
    return this.http.put<Sprint>(`${this.url}/${id}`, sprint);
  }
  patch(id: number, changes: Partial<SprintInput>): Observable<Sprint> {
    return this.http.patch<Sprint>(`${this.url}/${id}`, changes);
  }
  /** Moves unfinished tasks to another sprint, or back to their backlog when that is null. */
  complete(id: number, moveTo: number | null): Observable<Sprint> {
    return this.http.post<Sprint>(`${this.url}/${id}/complete`, { moveTo });
  }
  /** The backend returns the sprint's tasks to their backlog. */
  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
