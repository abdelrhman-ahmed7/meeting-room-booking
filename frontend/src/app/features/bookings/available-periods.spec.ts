import { Booking } from '../../core/models/booking.model';
import { availablePeriods } from './available-periods';

describe('availablePeriods', () => {
  it('shows open time before, between, and after bookings', () => {
    const bookings: Booking[] = [
      { id: 2, roomId: 1, title: 'Second', bookedBy: 'Alex',
        startTime: '2026-06-15T11:00:00Z', endTime: '2026-06-15T12:00:00Z',
        createdAt: '2026-01-01T00:00:00Z' },
      { id: 1, roomId: 1, title: 'First', bookedBy: 'Alex',
        startTime: '2026-06-15T07:00:00Z', endTime: '2026-06-15T08:00:00Z',
        createdAt: '2026-01-01T00:00:00Z' }
    ];

    expect(availablePeriods(bookings)).toEqual([
      { start: '08:00', end: '10:00' },
      { start: '11:00', end: '14:00' },
      { start: '15:00', end: '20:00' }
    ]);
  });
});
