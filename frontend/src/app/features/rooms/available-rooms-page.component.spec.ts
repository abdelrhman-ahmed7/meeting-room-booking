import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { API_BASE_URL } from '../../core/api-base-url.token';
import { Room } from '../../core/models/room.model';
import { cairoToday } from '../../shared/validators/cairo-date-time';
import { AvailableRoomsPageComponent } from './available-rooms-page.component';

describe('AvailableRoomsPageComponent', () => {
  let http: HttpTestingController;
  const room: Room = { id: 2, name: 'Meeting Room B', capacity: 6, floor: 1 };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '/api' }
      ]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function createPage() {
    const fixture = TestBed.createComponent(AvailableRoomsPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  function validForm(component: AvailableRoomsPageComponent): void {
    component.form.setValue({
      date: '2030-06-15', startTime: '10:00', endTime: '11:00', minCapacity: 6
    });
  }

  it('defaults to the current Cairo date and requires valid form values', async () => {
    const fixture = createPage();
    const component = fixture.componentInstance;
    expect(component.form.controls.date.value).toBe(cairoToday());

    await component.search();
    expect(component.form.invalid).toBeTrue();
    http.expectNone('/api/rooms/available');

    validForm(component);
    component.form.controls.minCapacity.setValue(0);
    await component.search();
    expect(component.form.controls.minCapacity.invalid).toBeTrue();
    http.expectNone('/api/rooms/available');

    component.form.controls.minCapacity.setValue(1.5);
    await component.search();
    expect(component.form.controls.minCapacity.invalid).toBeTrue();
    http.expectNone('/api/rooms/available');
  });

  it('shares working-hour and duration validation with the booking form', async () => {
    const fixture = createPage();
    const component = fixture.componentInstance;
    validForm(component);

    component.form.patchValue({ startTime: '07:59', endTime: '09:00' });
    await component.search();
    expect(component.form.hasError('outsideWorkingHours')).toBeTrue();

    component.form.patchValue({ startTime: '08:00', endTime: '12:01' });
    await component.search();
    expect(component.form.hasError('durationTooLong')).toBeTrue();

    component.form.patchValue({ startTime: '11:00', endTime: '10:00' });
    await component.search();
    expect(component.form.hasError('endNotAfterStart')).toBeTrue();
    http.expectNone('/api/rooms/available');
  });

  it('rejects past times and converts a Cairo search to UTC query parameters', async () => {
    const fixture = createPage();
    const component = fixture.componentInstance;
    component.form.setValue({
      date: '2020-01-15', startTime: '10:00', endTime: '11:00', minCapacity: 1
    });
    await component.search();
    expect(component.error()).toContain('past');
    http.expectNone('/api/rooms/available');

    validForm(component);
    const pending = component.search();
    const request = http.expectOne((item) => item.url === '/api/rooms/available');
    expect(request.request.params.get('startTime')).toBe('2030-06-15T07:00:00.000Z');
    expect(request.request.params.get('endTime')).toBe('2030-06-15T08:00:00.000Z');
    expect(request.request.params.get('minCapacity')).toBe('6');
    request.flush([room]);
    await pending;
    fixture.detectChanges();

    expect(component.rooms()).toEqual([room]);
    expect(fixture.nativeElement.textContent).toContain('1 room');
    const link = fixture.nativeElement.querySelector('.book-link') as HTMLAnchorElement;
    const target = new URL(link.href);
    expect(target.pathname).toBe('/rooms/2');
    expect(target.searchParams.get('date')).toBe('2030-06-15');
    expect(target.searchParams.get('startTime')).toBe('10:00');
  });

  it('shows an empty state when no rooms match', async () => {
    const fixture = createPage();
    validForm(fixture.componentInstance);
    const pending = fixture.componentInstance.search();
    http.expectOne((item) => item.url === '/api/rooms/available').flush([]);
    await pending;
    fixture.detectChanges();

    expect(fixture.componentInstance.searched()).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('0 rooms');
    expect(fixture.nativeElement.textContent).toContain('No rooms match');
  });

  it('shows API errors, keeps form values, and retries', async () => {
    const fixture = createPage();
    const component = fixture.componentInstance;
    validForm(component);
    const first = component.search();
    expect(component.loading()).toBeTrue();
    http.expectOne((item) => item.url === '/api/rooms/available').flush(
      { title: 'Search failed', detail: 'Please try again.' },
      { status: 500, statusText: 'Server Error' }
    );
    await first;
    fixture.detectChanges();
    expect(component.loading()).toBeFalse();
    expect(component.error()).toBe('Please try again.');
    expect(component.form.controls.startTime.value).toBe('10:00');

    const retry = component.search();
    http.expectOne((item) => item.url === '/api/rooms/available').flush([room]);
    await retry;
    expect(component.error()).toBeNull();
    expect(component.rooms()).toEqual([room]);
  });

  it('ignores stale responses after the user changes the search', async () => {
    const fixture = createPage();
    const component = fixture.componentInstance;
    validForm(component);
    const first = component.search();
    const oldRequest = http.expectOne((item) => item.url === '/api/rooms/available');

    component.form.patchValue({ startTime: '11:00', endTime: '12:00' });
    expect(component.loading()).toBeFalse();
    const second = component.search();
    const currentRequest = http.expectOne((item) => item.url === '/api/rooms/available');
    currentRequest.flush([room]);
    await second;
    oldRequest.flush([]);
    await first;

    expect(component.rooms()).toEqual([room]);
    expect(component.selection()?.startTime).toBe('11:00');
    expect(component.loading()).toBeFalse();
  });
});
