import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { API_BASE_URL } from '../../core/api-base-url.token';
import { RoomsListPageComponent } from './rooms-list-page.component';

describe('RoomsListPageComponent', () => {
  let http: HttpTestingController;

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

  it('shows room cards with schedule links from the API', async () => {
    const fixture = TestBed.createComponent(RoomsListPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/rooms').flush([
      { id: 1, name: 'Meeting Room A', capacity: 4, floor: 1 }
    ]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Meeting Room A');
    expect(fixture.nativeElement.textContent).toContain('Up to 4 people');
    expect(fixture.nativeElement.querySelector('a.schedule-link').getAttribute('href'))
      .toBe('/rooms/1');
  });

  it('shows empty and retry states', async () => {
    const fixture = TestBed.createComponent(RoomsListPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/rooms').flush([]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No rooms available');

    const reload = fixture.componentInstance.loadRooms();
    http.expectOne('/api/rooms').flush(
      { title: 'Unexpected error' }, { status: 500, statusText: 'Server Error' }
    );
    await reload;
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Try again');

    const retry = fixture.componentInstance.loadRooms();
    http.expectOne('/api/rooms').flush([]);
    await retry;
    expect(fixture.componentInstance.error()).toBeNull();
  });
});
