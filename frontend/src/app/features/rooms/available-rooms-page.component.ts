import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { apiErrorMessage } from '../../core/api-error';
import { Room } from '../../core/models/room.model';
import { RoomService } from '../../core/services/room.service';
import { StatusBannerComponent } from '../../shared/components/status-banner.component';
import { bookingTimesValidator } from '../../shared/validators/booking-times.validator';
import { cairoLocalToUtc, cairoToday } from '../../shared/validators/cairo-date-time';

interface SearchSelection {
  date: string;
  startTime: string;
  endTime: string;
}

@Component({
  selector: 'app-available-rooms-page',
  imports: [ReactiveFormsModule, RouterLink, StatusBannerComponent],
  templateUrl: './available-rooms-page.component.html',
  styleUrl: './available-rooms-page.component.scss'
})
export class AvailableRoomsPageComponent {
  private readonly roomService = inject(RoomService);
  private readonly destroyRef = inject(DestroyRef);
  private searchRequest = 0;

  readonly form = new FormGroup(
    {
      date: new FormControl(cairoToday(), { nonNullable: true, validators: Validators.required }),
      startTime: new FormControl('', { nonNullable: true, validators: Validators.required }),
      endTime: new FormControl('', { nonNullable: true, validators: Validators.required }),
      minCapacity: new FormControl<number | null>(1, {
        validators: [Validators.required, Validators.min(1), Validators.pattern(/^[1-9]\d*$/)]
      })
    },
    { validators: bookingTimesValidator }
  );

  readonly rooms = signal<Room[]>([]);
  readonly selection = signal<SearchSelection | null>(null);
  readonly loading = signal(false);
  readonly searched = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.searchRequest++;
      this.rooms.set([]);
      this.selection.set(null);
      this.searched.set(false);
      this.loading.set(false);
      this.error.set(null);
    });
  }

  async search(): Promise<void> {
    this.form.markAllAsTouched();
    this.error.set(null);
    if (this.form.invalid || this.loading()) {
      return;
    }

    const value = this.form.getRawValue();
    if (!Number.isSafeInteger(value.minCapacity) || value.minCapacity! <= 0) {
      this.form.controls.minCapacity.setErrors({ invalidCapacity: true });
      return;
    }

    const startUtc = cairoLocalToUtc(value.date, value.startTime);
    const endUtc = cairoLocalToUtc(value.date, value.endTime);
    if (!startUtc || !endUtc) {
      this.error.set('Choose a valid Cairo date and time range.');
      return;
    }
    if (Date.parse(startUtc) < Date.now()) {
      this.error.set('Start time must not be in the past.');
      return;
    }

    const request = ++this.searchRequest;
    this.rooms.set([]);
    this.selection.set(null);
    this.searched.set(false);
    this.loading.set(true);
    try {
      const rooms = await firstValueFrom(
        this.roomService.getAvailableRooms(startUtc, endUtc, value.minCapacity!)
      );
      if (request === this.searchRequest) {
        this.rooms.set(rooms);
        this.selection.set({
          date: value.date, startTime: value.startTime, endTime: value.endTime
        });
        this.searched.set(true);
      }
    } catch (error) {
      if (request === this.searchRequest) {
        this.error.set(apiErrorMessage(error));
      }
    } finally {
      if (request === this.searchRequest) {
        this.loading.set(false);
      }
    }
  }
}
