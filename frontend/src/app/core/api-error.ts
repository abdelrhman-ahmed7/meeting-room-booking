import { HttpErrorResponse } from '@angular/common/http';

export function apiErrorMessage(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) {
    return 'Something went wrong. Please try again.';
  }

  if (error.status === 0) {
    return 'The API is unavailable. Start the backend and trust its local HTTPS certificate.';
  }

  const problem = error.error as {
    detail?: unknown;
    title?: unknown;
    errors?: Record<string, string[]>;
  } | null;

  if (typeof problem?.detail === 'string' && problem.detail.trim()) {
    return problem.detail;
  }

  const validationMessage = problem?.errors && Object.values(problem.errors).flat()[0];
  if (validationMessage) {
    return validationMessage;
  }

  return typeof problem?.title === 'string' && problem.title.trim()
    ? problem.title
    : `The request failed (${error.status}). Please try again.`;
}
