import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '../../environments/environment';
import { DataList } from '../common/data-list';
import { Comment } from './comment.models';

/** Endpoints for the comments on tasks. */
@Injectable({ providedIn: 'root' })
export class CommentApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/comments`;

  ofTask(taskId: number): Observable<Comment[]> {
    return this.http
      .get<DataList<Comment>>(this.url, { params: { taskId } })
      .pipe(map((response) => response.data));
  }
  create(taskId: number, content: string, parentCommentId?: number): Observable<Comment> {
    return this.http.post<Comment>(this.url, { taskId, content, parentCommentId });
  }
  update(id: number, content: string): Observable<Comment> {
    return this.http.patch<Comment>(`${this.url}/${id}`, { content });
  }
  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
