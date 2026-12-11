import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_BASE_URL } from '../../core/api-base-url.token';
import { Booking } from '../../core/models/booking.model';
import { Room } from '../../core/models/room.model';
import { BookingFormComponent } from './booking-form.component';

describe('BookingFormComponent', () => {
  let http: HttpTestingController;
  const room: Room = { id: 1, name: 'Meeting Room A', capacity: 4, floor: 1 };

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

  it('sends Cairo times as UTC and emits the created booking', async () => {
    const fixture = TestBed.createComponent(BookingFormComponent);
    fixture.componentRef.setInput('room', room);
    fixture.componentRef.setInput('date', '2030-06-15');
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const created = jasmine.createSpy('created');
    component.created.subscribe(created);
    component.form.setValue({
      title: '  Planning meeting  ',
      bookedBy: '  alex@example.com  ',
      startTime: '10:00',
      endTime: '11:00'
    });

    const submission = component.submit();
    const request = http.expectOne('/api/bookings');
    expect(request.request.body).toEqual({
      roomId: 1,
      title: 'Planning meeting',
      bookedBy: 'alex@example.com',
      startTime: '2030-06-15T07:00:00.000Z',
      endTime: '2030-06-15T08:00:00.000Z'
    });
    const booking: Booking = {
      id: 10,
      ...request.request.body,
      createdAt: '2026-12-11T12:00:00Z'
    };
    request.flush(booking);
    await submission;

    expect(created).toHaveBeenCalledOnceWith(booking);
    expect(component.form.controls.title.value).toBe('');
  });

  it('prefills only the selected search times', () => {
    const fixture = TestBed.createComponent(BookingFormComponent);
    fixture.componentRef.setInput('room', room);
    fixture.componentRef.setInput('date', '2030-06-15');
    fixture.componentRef.setInput('prefill', { startTime: '13:15', endTime: '14:30' });
    fixture.detectChanges();

    expect(fixture.componentInstance.form.getRawValue()).toEqual({
      title: '', bookedBy: '', startTime: '13:15', endTime: '14:30'
    });
  });

  it('blocks blank text and bookings over four hours before requesting the API', async () => {
    const fixture = TestBed.createComponent(BookingFormComponent);
    fixture.componentRef.setInput('room', room);
    fixture.componentRef.setInput('date', '2030-06-15');
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.form.setValue({
      title: '   ', bookedBy: 'Alex', startTime: '08:00', endTime: '12:01'
    });

    await component.submit();

    expect(component.form.invalid).toBeTrue();
    expect(component.form.hasError('durationTooLong')).toBeTrue();
    http.expectNone('/api/bookings');
  });

  it('preserves values and requests a schedule refresh on conflict', async () => {
    const fixture = TestBed.createComponent(BookingFormComponent);
    fixture.componentRef.setInput('room', room);
    fixture.componentRef.setInput('date', '2030-06-15');
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const conflict = jasmine.createSpy('conflict');
    component.conflict.subscribe(conflict);
    component.form.setValue({
      title: 'Planning meeting', bookedBy: 'Alex', startTime: '10:00', endTime: '11:00'
    });

    const submission = component.submit();
    http.expectOne('/api/bookings').flush(
      { title: 'Booking conflict', detail: 'The room is already booked during the requested time.' },
      { status: 409, statusText: 'Conflict' }
    );
    await submission;
    fixture.detectChanges();

    expect(component.error()).toContain('no longer available');
    expect(fixture.nativeElement.textContent).toContain('no longer available');
    expect(component.form.controls.title.value).toBe('Planning meeting');
    expect(conflict).toHaveBeenCalledTimes(1);
  });

  it('rejects a past start time before sending a request', async () => {
    const fixture = TestBed.createComponent(BookingFormComponent);
    fixture.componentRef.setInput('room', room);
    fixture.componentRef.setInput('date', '2020-01-15');
    fixture.detectChanges();
    fixture.componentInstance.form.setValue({
      title: 'Old meeting', bookedBy: 'Alex', startTime: '10:00', endTime: '11:00'
    });

    await fixture.componentInstance.submit();

    expect(fixture.componentInstance.error()).toContain('past');
    http.expectNone('/api/bookings');
  });
});
