import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { apiErrorMessage } from '../../core/api-error';
import { Booking } from '../../core/models/booking.model';
import { Room } from '../../core/models/room.model';
import { BookingService } from '../../core/services/booking.service';
import { RoomService } from '../../core/services/room.service';
import { StatusBannerComponent } from '../../shared/components/status-banner.component';
import { cairoLocalToUtc, cairoToday, shiftCairoDate } from '../../shared/validators/cairo-date-time';
import { availablePeriods } from '../bookings/available-periods';
import { BookingFormComponent } from '../bookings/booking-form.component';
import { BookingListComponent } from '../bookings/booking-list.component';

@Component({
  selector: 'app-room-schedule-page',
  imports: [RouterLink, BookingFormComponent, BookingListComponent, StatusBannerComponent],
  templateUrl: './room-schedule-page.component.html',
  styleUrl: './room-schedule-page.component.scss'
})
export class RoomSchedulePageComponent implements OnInit {
  private readonly roomService = inject(RoomService);
  private readonly bookingService = inject(BookingService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private scheduleRequest = 0;

  readonly rooms = signal<Room[]>([]);
  readonly roomId = signal<number | null>(null);
  readonly room = computed(() => this.rooms().find((item) => item.id === this.roomId()) ?? null);
  readonly selectedDate = signal(cairoToday());
  readonly bookings = signal<Booking[]>([]);
  readonly openPeriods = computed(() => availablePeriods(this.bookings()));
  readonly roomsLoading = signal(true);
  readonly scheduleLoading = signal(false);
  readonly deletingId = signal<number | null>(null);
  readonly showBookingForm = signal(false);
  readonly prefill = signal<{ startTime: string; endTime: string } | null>(null);
  readonly roomsError = signal<string | null>(null);
  readonly routeError = signal<string | null>(null);
  readonly scheduleError = signal<string | null>(null);
  readonly feedback = signal<{ kind: 'success' | 'error'; message: string } | null>(null);

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((parameters) => {
      const rawId = parameters.get('id');
      const id = rawId && /^[1-9]\d*$/.test(rawId) ? Number(rawId) : NaN;
      this.roomId.set(Number.isSafeInteger(id) ? id : null);
      this.routeError.set(this.roomId() === null ? 'Enter a valid room ID.' : null);
      this.scheduleRequest++;
      this.bookings.set([]);
      this.scheduleLoading.set(false);
      this.showBookingForm.set(false);
      this.prefill.set(null);
      this.feedback.set(null);
      if (!this.roomsLoading() && !this.roomsError()) {
        this.resolveRoom();
      }
    });
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((parameters) => {
      const date = parameters.get('date');
      const startTime = parameters.get('startTime');
      const endTime = parameters.get('endTime');
      if (parameters.get('booking') !== '1' || !date || !startTime || !endTime ||
          !cairoLocalToUtc(date, startTime) || !cairoLocalToUtc(date, endTime)) {
        this.prefill.set(null);
        return;
      }

      this.selectedDate.set(date);
      this.prefill.set({ startTime, endTime });
      this.showBookingForm.set(true);
      if (!this.roomsLoading() && this.room()) {
        void this.loadBookings();
      }
    });
    void this.loadRooms();
  }

  async loadRooms(): Promise<void> {
    this.roomsLoading.set(true);
    this.roomsError.set(null);
    try {
      this.rooms.set(await firstValueFrom(this.roomService.getRooms()));
      this.resolveRoom();
    } catch (error) {
      this.roomsError.set(apiErrorMessage(error));
    } finally {
      this.roomsLoading.set(false);
    }
  }

  private resolveRoom(): void {
    const id = this.roomId();
    if (id === null) {
      return;
    }
    if (!this.rooms().some((room) => room.id === id)) {
      this.routeError.set(`Room ${id} was not found.`);
      return;
    }
    this.routeError.set(null);
    void this.loadBookings();
  }

  changeDate(event: Event): void {
    this.setDate((event.target as HTMLInputElement).value);
  }

  previousDay(): void {
    this.setDate(shiftCairoDate(this.selectedDate(), -1));
  }

  nextDay(): void {
    this.setDate(shiftCairoDate(this.selectedDate(), 1));
  }

  today(): void {
    this.setDate(cairoToday());
  }

  private setDate(date: string): void {
    if (!date || date === this.selectedDate()) {
      return;
    }
    this.selectedDate.set(date);
    this.feedback.set(null);
    this.showBookingForm.set(false);
    this.prefill.set(null);
    void this.loadBookings();
  }

  async loadBookings(): Promise<void> {
    const id = this.roomId();
    const request = ++this.scheduleRequest;
    this.bookings.set([]);
    this.scheduleError.set(null);
    if (id === null || !this.room()) {
      this.scheduleLoading.set(false);
      return;
    }

    this.scheduleLoading.set(true);
    try {
      const bookings = await firstValueFrom(
        this.bookingService.getDailyBookings(id, this.selectedDate())
      );
      if (request === this.scheduleRequest) {
        this.bookings.set(bookings);
      }
    } catch (error) {
      if (request === this.scheduleRequest) {
        this.scheduleError.set(apiErrorMessage(error));
      }
    } finally {
      if (request === this.scheduleRequest) {
        this.scheduleLoading.set(false);
      }
    }
  }

  bookingCreated(): void {
    this.showBookingForm.set(false);
    this.prefill.set(null);
    this.feedback.set({ kind: 'success', message: 'Booking created successfully.' });
    void this.loadBookings();
  }

  bookingConflict(): void {
    void this.loadBookings();
  }

  async cancelBooking(booking: Booking): Promise<void> {
    if (this.deletingId() !== null || !window.confirm(`Cancel the booking "${booking.title}"?`)) {
      return;
    }

    this.feedback.set(null);
    this.deletingId.set(booking.id);
    try {
      await firstValueFrom(this.bookingService.cancelBooking(booking.id));
      this.feedback.set({ kind: 'success', message: 'Booking cancelled successfully.' });
      await this.loadBookings();
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 404) {
        this.feedback.set({
          kind: 'error',
          message: 'This booking was already cancelled. The schedule has been refreshed.'
        });
        await this.loadBookings();
      } else {
        this.feedback.set({ kind: 'error', message: apiErrorMessage(error) });
      }
    } finally {
      this.deletingId.set(null);
    }
  }
}
