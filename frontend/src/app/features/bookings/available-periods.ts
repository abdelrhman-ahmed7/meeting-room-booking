import { Booking } from '../../core/models/booking.model';
import { cairoTime } from '../../shared/validators/cairo-date-time';

export interface AvailablePeriod {
  start: string;
  end: string;
}

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function toTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export function availablePeriods(bookings: Booking[]): AvailablePeriod[] {
  const intervals = bookings
    .map((booking) => ({
      start: toMinutes(cairoTime(booking.startTime)),
      end: toMinutes(cairoTime(booking.endTime))
    }))
    .sort((left, right) => left.start - right.start);
  const available: AvailablePeriod[] = [];
  let cursor = 8 * 60;

  for (const interval of intervals) {
    const start = Math.max(8 * 60, Math.min(20 * 60, interval.start));
    const end = Math.max(8 * 60, Math.min(20 * 60, interval.end));
    if (start > cursor) {
      available.push({ start: toTime(cursor), end: toTime(start) });
    }
    cursor = Math.max(cursor, end);
  }

  if (cursor < 20 * 60) {
    available.push({ start: toTime(cursor), end: '20:00' });
  }

  return available;
}
