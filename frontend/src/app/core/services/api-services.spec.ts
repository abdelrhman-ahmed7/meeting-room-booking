import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_BASE_URL } from '../api-base-url.token';
import { Booking, CreateBookingRequest } from '../models/booking.model';
import { Room } from '../models/room.model';
import { BookingService } from './booking.service';
import { RoomService } from './room.service';

describe('API services', () => {
  let http: HttpTestingController;
  let roomService: RoomService;
  let bookingService: BookingService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://localhost:7046/api' }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    roomService = TestBed.inject(RoomService);
    bookingService = TestBed.inject(BookingService);
  });

  afterEach(() => http.verify());

  it('gets rooms through the configured API base URL', () => {
    const rooms: Room[] = [{ id: 1, name: 'Meeting Room A', capacity: 4, floor: 1 }];
    let received: Room[] | undefined;

    roomService.getRooms().subscribe((result) => (received = result));
    const request = http.expectOne('https://localhost:7046/api/rooms');
    expect(request.request.method).toBe('GET');
    request.flush(rooms);
    expect(received).toEqual(rooms);
  });

  it('gets the selected room schedule with its date query', () => {
    let received: Booking[] | undefined;

    bookingService.getDailyBookings(2, '2030-06-15').subscribe((result) => (received = result));
    const request = http.expectOne(
      (item) => item.url === 'https://localhost:7046/api/rooms/2/bookings'
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('date')).toBe('2030-06-15');
    request.flush([]);
    expect(received).toEqual([]);
  });

  it('searches available rooms with explicit UTC timestamps and minimum capacity', () => {
    const rooms: Room[] = [{ id: 2, name: 'Meeting Room B', capacity: 6, floor: 1 }];
    let received: Room[] | undefined;

    roomService.getAvailableRooms('2030-06-15T07:00:00.000Z',
      '2030-06-15T08:00:00.000Z', 6).subscribe((result) => (received = result));
    const request = http.expectOne((item) =>
      item.url === 'https://localhost:7046/api/rooms/available');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('startTime')).toBe('2030-06-15T07:00:00.000Z');
    expect(request.request.params.get('endTime')).toBe('2030-06-15T08:00:00.000Z');
    expect(request.request.params.get('minCapacity')).toBe('6');
    request.flush(rooms);
    expect(received).toEqual(rooms);
  });

  it('creates and cancels a booking through the API', () => {
    const payload: CreateBookingRequest = {
      roomId: 1,
      title: 'Planning meeting',
      bookedBy: 'Alex',
      startTime: '2030-06-15T07:00:00Z',
      endTime: '2030-06-15T08:00:00Z'
    };
    const created: Booking = { id: 8, ...payload, createdAt: '2026-12-11T12:00:00Z' };
    let received: Booking | undefined;

    bookingService.createBooking(payload).subscribe((result) => (received = result));
    const post = http.expectOne('https://localhost:7046/api/bookings');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual(payload);
    post.flush(created);
    expect(received).toEqual(created);

    bookingService.cancelBooking(8).subscribe();
    const deletion = http.expectOne('https://localhost:7046/api/bookings/8');
    expect(deletion.request.method).toBe('DELETE');
    deletion.flush(null);
  });
});
