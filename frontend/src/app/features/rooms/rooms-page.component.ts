import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { apiErrorMessage } from '../../core/api-error';
import { Booking } from '../../core/models/booking.model';
import { Room } from '../../core/models/room.model';
import { BookingService } from '../../core/services/booking.service';
import { RoomService } from '../../core/services/room.service';
import { BookingFormComponent } from '../bookings/booking-form.component';
import { BookingListComponent } from '../bookings/booking-list.component';
import { StatusBannerComponent } from '../../shared/components/status-banner.component';
import { cairoToday } from '../../shared/validators/cairo-date-time';

@Component({
  selector: 'app-rooms-page',
  imports: [BookingFormComponent, BookingListComponent, StatusBannerComponent],
  templateUrl: './rooms-page.component.html',
  styleUrl: './rooms-page.component.scss'
})
export class RoomsPageComponent implements OnInit {
  private readonly roomService = inject(RoomService);
  private readonly bookingService = inject(BookingService);
  private scheduleRequest = 0;

  readonly rooms = signal<Room[]>([]);
  readonly selectedRoomId = signal<number | null>(null);
  readonly selectedRoom = computed(() =>
    this.rooms().find((room) => room.id === this.selectedRoomId()) ?? null
  );
  readonly selectedDate = signal(cairoToday());
  readonly bookings = signal<Booking[]>([]);
  readonly roomsLoading = signal(true);
  readonly scheduleLoading = signal(false);
  readonly deletingId = signal<number | null>(null);
  readonly roomsError = signal<string | null>(null);
  readonly scheduleError = signal<string | null>(null);
  readonly feedback = signal<{ kind: 'success' | 'error'; message: string } | null>(null);

  ngOnInit(): void {
    void this.loadRooms();
  }

  async loadRooms(): Promise<void> {
    this.roomsLoading.set(true);
    this.roomsError.set(null);
    try {
      const rooms = await firstValueFrom(this.roomService.getRooms());
      this.rooms.set(rooms);
      const selectedId = this.selectedRoomId();
      if (!rooms.some((room) => room.id === selectedId)) {
        this.selectedRoomId.set(rooms[0]?.id ?? null);
      }
      await this.loadBookings();
    } catch (error) {
      this.roomsError.set(apiErrorMessage(error));
    } finally {
      this.roomsLoading.set(false);
    }
  }

  selectRoom(room: Room): void {
    if (room.id === this.selectedRoomId()) {
      return;
    }
    this.selectedRoomId.set(room.id);
    this.feedback.set(null);
    void this.loadBookings();
  }

  changeDate(event: Event): void {
    const date = (event.target as HTMLInputElement).value;
    if (!date || date === this.selectedDate()) {
      return;
    }
    this.selectedDate.set(date);
    this.feedback.set(null);
    void this.loadBookings();
  }

  async loadBookings(): Promise<void> {
    const roomId = this.selectedRoomId();
    const request = ++this.scheduleRequest;
    this.bookings.set([]);
    this.scheduleError.set(null);
    if (roomId === null) {
      return;
    }

    this.scheduleLoading.set(true);
    try {
      const bookings = await firstValueFrom(
        this.bookingService.getDailyBookings(roomId, this.selectedDate())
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
    this.feedback.set({ kind: 'success', message: 'Booking created successfully.' });
    void this.loadBookings();
  }

  async cancelBooking(booking: Booking): Promise<void> {
    if (this.deletingId() !== null ||
        !window.confirm(`Cancel the booking "${booking.title}"?`)) {
      return;
    }

    this.feedback.set(null);
    this.deletingId.set(booking.id);
    try {
      await firstValueFrom(this.bookingService.cancelBooking(booking.id));
      this.feedback.set({ kind: 'success', message: 'Booking cancelled successfully.' });
      await this.loadBookings();
    } catch (error) {
      this.feedback.set({ kind: 'error', message: apiErrorMessage(error) });
    } finally {
      this.deletingId.set(null);
    }
  }
}
