import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '../../environments/environment';
import { DataList } from '../common/data-list';
import { Backlog } from './backlog.models';

/** Endpoints for backlogs. */
@Injectable({ providedIn: 'root' })
export class BacklogApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/backlogs`;

  all(): Observable<Backlog[]> {
    return this.http.get<DataList<Backlog>>(this.url).pipe(map((response) => response.data));
  }
  create(name: string): Observable<string> {
    // Answers with a plain sentence instead of the created backlog.
    return this.http.post(this.url, { name }, { responseType: 'text' });
  }
  rename(id: number, name: string): Observable<Backlog> {
    return this.http.put<Backlog>(`${this.url}/${id}`, { name });
  }
  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
