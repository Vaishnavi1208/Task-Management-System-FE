import { HttpErrorResponse } from '@angular/common/http';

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
