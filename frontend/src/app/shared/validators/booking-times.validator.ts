import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

function minutesSinceMidnight(value: string): number | null {
  if (!/^\d{2}:\d{2}$/.test(value)) {
    return null;
  }

  const [hours, minutes] = value.split(':').map(Number);
  if (hours > 23 || minutes > 59) {
    return null;
  }

  return hours * 60 + minutes;
}

export const bookingTimesValidator: ValidatorFn = (
  group: AbstractControl
): ValidationErrors | null => {
  const startValue = group.get('startTime')?.value as string | undefined;
  const endValue = group.get('endTime')?.value as string | undefined;
  if (!startValue || !endValue) {
    return null;
  }

  const start = minutesSinceMidnight(startValue);
  const end = minutesSinceMidnight(endValue);
  if (start === null || end === null) {
    return { invalidTime: true };
  }
  if (end <= start) {
    return { endNotAfterStart: true };
  }
  if (start < 8 * 60 || end > 20 * 60) {
    return { outsideWorkingHours: true };
  }
  if (end - start > 4 * 60) {
    return { durationTooLong: true };
  }

  return null;
};
