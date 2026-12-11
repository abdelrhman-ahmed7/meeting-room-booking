import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, ParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { API_BASE_URL } from '../../core/api-base-url.token';
import { Booking } from '../../core/models/booking.model';
import { Room } from '../../core/models/room.model';
import { RoomSchedulePageComponent } from './room-schedule-page.component';

describe('RoomSchedulePageComponent', () => {
  let http: HttpTestingController;
  let routeParameters: BehaviorSubject<ParamMap>;
  let queryParameters: BehaviorSubject<ParamMap>;
  const rooms: Room[] = [
    { id: 1, name: 'Meeting Room A', capacity: 4, floor: 1 },
    { id: 2, name: 'Meeting Room B', capacity: 6, floor: 1 }
  ];
  const booking: Booking = {
    id: 7, roomId: 1, title: 'Planning meeting', bookedBy: 'Alex',
    startTime: '2030-06-15T07:00:00Z', endTime: '2030-06-15T08:00:00Z',
    createdAt: '2026-12-11T12:00:00Z'
  };

  beforeEach(() => {
    routeParameters = new BehaviorSubject<ParamMap>(convertToParamMap({ id: '1' }));
    queryParameters = new BehaviorSubject<ParamMap>(convertToParamMap({}));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '/api' },
        { provide: ActivatedRoute, useValue: {
          paramMap: routeParameters.asObservable(), queryParamMap: queryParameters.asObservable()
        } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the selected room, schedule, and open periods', async () => {
    const fixture = TestBed.createComponent(RoomSchedulePageComponent);
    fixture.detectChanges();
    http.expectOne('/api/rooms').flush(rooms);
    await Promise.resolve();
    const request = http.expectOne((item) => item.url === '/api/rooms/1/bookings');
    expect(request.request.params.get('date')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    request.flush([booking]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.room()?.name).toBe('Meeting Room A');
    expect(fixture.nativeElement.textContent).toContain('Planning meeting');
    expect(fixture.componentInstance.openPeriods().length).toBeGreaterThan(0);
  });

  it('preserves search date and opens the booking form with selected times', async () => {
    queryParameters.next(convertToParamMap({
      date: '2030-06-15', startTime: '10:00', endTime: '11:00', booking: '1'
    }));
    const fixture = TestBed.createComponent(RoomSchedulePageComponent);
    fixture.detectChanges();
    http.expectOne('/api/rooms').flush(rooms);
    await Promise.resolve();
    const schedule = http.expectOne((item) => item.url === '/api/rooms/1/bookings');
    expect(schedule.request.params.get('date')).toBe('2030-06-15');
    schedule.flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedDate()).toBe('2030-06-15');
    expect(fixture.componentInstance.showBookingForm()).toBeTrue();
    expect((fixture.nativeElement.querySelector('#start-time') as HTMLInputElement).value).toBe('10:00');
    expect((fixture.nativeElement.querySelector('#end-time') as HTMLInputElement).value).toBe('11:00');
    expect((fixture.nativeElement.querySelector('#booking-title') as HTMLInputElement).value).toBe('');
  });

  it('ignores stale schedule responses after changing dates and rooms', async () => {
    const fixture = TestBed.createComponent(RoomSchedulePageComponent);
    fixture.detectChanges();
    http.expectOne('/api/rooms').flush(rooms);
    await Promise.resolve();
    const original = http.expectOne((item) => item.url === '/api/rooms/1/bookings');

    fixture.componentInstance.nextDay();
    const nextDay = http.expectOne((item) => item.url === '/api/rooms/1/bookings');
    expect(nextDay.request.params.get('date')).not.toBe(original.request.params.get('date'));
    nextDay.flush([booking]);
    await Promise.resolve();
    original.flush([]);
    await fixture.whenStable();
    expect(fixture.componentInstance.bookings()).toEqual([booking]);

    routeParameters.next(convertToParamMap({ id: '2' }));
    http.expectOne((item) => item.url === '/api/rooms/2/bookings').flush([]);
    await fixture.whenStable();
    expect(fixture.componentInstance.room()?.id).toBe(2);
  });

  it('rejects invalid and nonexistent room IDs without a schedule request', async () => {
    routeParameters.next(convertToParamMap({ id: 'abc' }));
    const fixture = TestBed.createComponent(RoomSchedulePageComponent);
    fixture.detectChanges();
    http.expectOne('/api/rooms').flush(rooms);
    await fixture.whenStable();
    expect(fixture.componentInstance.routeError()).toContain('valid room ID');
    http.expectNone((item) => item.url.includes('/bookings'));

    routeParameters.next(convertToParamMap({ id: '999' }));
    expect(fixture.componentInstance.routeError()).toContain('not found');
    http.expectNone((item) => item.url.includes('/bookings'));
  });

  it('cancels a booking and reloads the schedule', async () => {
    const fixture = TestBed.createComponent(RoomSchedulePageComponent);
    fixture.detectChanges();
    http.expectOne('/api/rooms').flush(rooms);
    await Promise.resolve();
    http.expectOne((item) => item.url === '/api/rooms/1/bookings').flush([booking]);
    await fixture.whenStable();
    spyOn(window, 'confirm').and.returnValue(true);

    const cancellation = fixture.componentInstance.cancelBooking(booking);
    http.expectOne('/api/bookings/7').flush(null);
    await Promise.resolve();
    http.expectOne((item) => item.url === '/api/rooms/1/bookings').flush([]);
    await cancellation;

    expect(fixture.componentInstance.bookings()).toEqual([]);
    expect(fixture.componentInstance.feedback()?.message).toContain('cancelled');
  });

  it('refreshes when a booking was already cancelled elsewhere', async () => {
    const fixture = TestBed.createComponent(RoomSchedulePageComponent);
    fixture.detectChanges();
    http.expectOne('/api/rooms').flush(rooms);
    await Promise.resolve();
    http.expectOne((item) => item.url === '/api/rooms/1/bookings').flush([booking]);
    await fixture.whenStable();
    spyOn(window, 'confirm').and.returnValue(true);

    const cancellation = fixture.componentInstance.cancelBooking(booking);
    http.expectOne('/api/bookings/7').flush(
      { title: 'Not found', detail: 'Booking 7 was not found.' },
      { status: 404, statusText: 'Not Found' }
    );
    await Promise.resolve();
    http.expectOne((item) => item.url === '/api/rooms/1/bookings').flush([]);
    await cancellation;

    expect(fixture.componentInstance.bookings()).toEqual([]);
    expect(fixture.componentInstance.feedback()?.message).toContain('already cancelled');
  });
});
