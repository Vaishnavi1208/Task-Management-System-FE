import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '../../environments/environment';
import { DataList } from '../common/data-list';
import { User } from './user.models';

/** Endpoints for user accounts. */
@Injectable({ providedIn: 'root' })
export class UserApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/users`;

  all(): Observable<User[]> {
    return this.http.get<DataList<User>>(this.url).pipe(map((response) => response.data));
  }
  create(username: string, password: string): Observable<User> {
    return this.http.post<User>(this.url, { username, password });
  }
  update(id: number, changes: { username?: string; password?: string }): Observable<User> {
    return this.http.patch<User>(`${this.url}/${id}`, changes);
  }
  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
