import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_BASE_URL } from '../../core/api-base-url.token';
import { Booking } from '../../core/models/booking.model';
import { Room } from '../../core/models/room.model';
import { RoomsPageComponent } from './rooms-page.component';

describe('RoomsPageComponent', () => {
  let http: HttpTestingController;
  const rooms: Room[] = [
    { id: 1, name: 'Meeting Room A', capacity: 4, floor: 1 },
    { id: 2, name: 'Meeting Room B', capacity: 6, floor: 1 }
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '/api' }
      ]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads rooms and the selected room daily schedule', async () => {
    const fixture = TestBed.createComponent(RoomsPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/rooms').flush(rooms);
    await Promise.resolve();

    const schedule = http.expectOne((request) => request.url === '/api/rooms/1/bookings');
    expect(schedule.request.params.get('date')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    schedule.flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedRoom()?.name).toBe('Meeting Room A');
    expect(fixture.nativeElement.textContent).toContain('No bookings for this day');

    fixture.componentInstance.selectRoom(rooms[1]);
    http.expectOne((request) => request.url === '/api/rooms/2/bookings').flush([]);
    await fixture.whenStable();
    expect(fixture.componentInstance.selectedRoom()?.name).toBe('Meeting Room B');
  });

  it('cancels a booking and reloads the schedule', async () => {
    const fixture = TestBed.createComponent(RoomsPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/rooms').flush(rooms);
    await Promise.resolve();
    const booking: Booking = {
      id: 7,
      roomId: 1,
      title: 'Planning meeting',
      bookedBy: 'Alex',
      startTime: '2030-06-15T07:00:00Z',
      endTime: '2030-06-15T08:00:00Z',
      createdAt: '2026-12-11T12:00:00Z'
    };
    http.expectOne((request) => request.url === '/api/rooms/1/bookings').flush([booking]);
    await fixture.whenStable();
    spyOn(window, 'confirm').and.returnValue(true);

    const cancellation = fixture.componentInstance.cancelBooking(booking);
    const deletion = http.expectOne('/api/bookings/7');
    expect(deletion.request.method).toBe('DELETE');
    deletion.flush(null);
    await Promise.resolve();
    http.expectOne((request) => request.url === '/api/rooms/1/bookings').flush([]);
    await cancellation;

    expect(fixture.componentInstance.bookings()).toEqual([]);
    expect(fixture.componentInstance.feedback()?.message).toContain('cancelled');
  });
});
