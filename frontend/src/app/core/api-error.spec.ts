import { HttpErrorResponse } from '@angular/common/http';

import { apiErrorMessage } from './api-error';

describe('apiErrorMessage', () => {
  it('reads backend ProblemDetails for 400, 404, and 409', () => {
    for (const status of [400, 404, 409]) {
      const error = new HttpErrorResponse({
        status,
        error: { title: 'Request failed', detail: `Backend detail ${status}` }
      });
      expect(apiErrorMessage(error)).toBe(`Backend detail ${status}`);
    }
  });

  it('reads ValidationProblemDetails errors', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { errors: { StartTime: ['Start time is required.'] } }
    });
    expect(apiErrorMessage(error)).toBe('Start time is required.');
  });

  it('handles server and network failures', () => {
    expect(apiErrorMessage(new HttpErrorResponse({
      status: 500, error: { title: 'An unexpected error occurred.' }
    }))).toContain('unexpected error');
    expect(apiErrorMessage(new HttpErrorResponse({ status: 0 }))).toContain('API is unavailable');
  });
});
