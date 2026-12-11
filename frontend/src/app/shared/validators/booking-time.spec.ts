import { FormControl, FormGroup } from '@angular/forms';

import { bookingTimesValidator } from './booking-times.validator';
import { cairoLocalToUtc, cairoToday, shiftCairoDate } from './cairo-date-time';

describe('Cairo booking time', () => {
  it('converts Cairo winter and summer times to UTC', () => {
    expect(cairoLocalToUtc('2026-01-15', '10:00')).toBe('2026-01-15T08:00:00.000Z');
    expect(cairoLocalToUtc('2026-06-15', '10:00')).toBe('2026-06-15T07:00:00.000Z');
  });

  it('uses Cairo rather than the browser timezone for today', () => {
    expect(cairoToday(new Date('2026-01-01T22:30:00Z'))).toBe('2026-01-02');
  });

  it('moves calendar dates across daylight saving changes without shifting the selected day', () => {
    expect(shiftCairoDate('2026-04-24', 1)).toBe('2026-04-25');
    expect(shiftCairoDate('2026-04-25', -1)).toBe('2026-04-24');
  });

  it('rejects invalid local values', () => {
    expect(cairoLocalToUtc('2026-02-30', '10:00')).toBeNull();
    expect(cairoLocalToUtc('2026-06-15', '25:00')).toBeNull();
  });

  it('allows the inclusive working-hours and four-hour boundaries', () => {
    const form = new FormGroup(
      {
        startTime: new FormControl('08:00'),
        endTime: new FormControl('12:00')
      },
      { validators: bookingTimesValidator }
    );

    expect(form.valid).toBeTrue();
    form.setValue({ startTime: '16:00', endTime: '20:00' });
    expect(form.valid).toBeTrue();
  });

  it('rejects reversed, long, and out-of-hours intervals', () => {
    const form = new FormGroup(
      {
        startTime: new FormControl('10:00'),
        endTime: new FormControl('09:00')
      },
      { validators: bookingTimesValidator }
    );

    expect(form.hasError('endNotAfterStart')).toBeTrue();
    form.setValue({ startTime: '08:00', endTime: '12:01' });
    expect(form.hasError('durationTooLong')).toBeTrue();
    form.setValue({ startTime: '07:59', endTime: '08:30' });
    expect(form.hasError('outsideWorkingHours')).toBeTrue();
  });
});
