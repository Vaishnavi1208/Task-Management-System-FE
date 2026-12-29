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
  /** PUT, because the backend's PATCH cannot clear a goal or a date. */
  update(id: number, sprint: SprintInput): Observable<Sprint> {
    return this.http.put<Sprint>(`${this.url}/${id}`, sprint);
  }
  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
