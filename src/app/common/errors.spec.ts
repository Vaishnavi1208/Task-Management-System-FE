import { HttpErrorResponse } from '@angular/common/http';

import { errorMessage } from './errors';

const failure = (status: number, error: unknown = null) => new HttpErrorResponse({ status, error });

describe('errorMessage', () => {
  it('says when the backend cannot be reached', () => {
    for (const status of [0, 502, 504]) {
      expect(errorMessage(failure(status))).toContain('cannot be reached');
    }
  });

  it('shows what the backend reports about a refused request, but no server internals', () => {
    expect(errorMessage(failure(409, { message: 'Username is already in use' }))).toBe(
      'Username is already in use',
    );
    expect(errorMessage(failure(500, { message: 'NullPointerException' }))).toBe(
      'The request failed (500).',
    );
  });
});
