import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, OnInit, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { apiErrorMessage } from '../../core/api-error';
import { Booking } from '../../core/models/booking.model';
import { Room } from '../../core/models/room.model';
import { BookingService } from '../../core/services/booking.service';
import { StatusBannerComponent } from '../../shared/components/status-banner.component';
import { bookingTimesValidator } from '../../shared/validators/booking-times.validator';
import { cairoLocalToUtc } from '../../shared/validators/cairo-date-time';

@Component({
  selector: 'app-booking-form',
  imports: [ReactiveFormsModule, StatusBannerComponent],
  templateUrl: './booking-form.component.html',
  styleUrl: './booking-form.component.scss'
})
export class BookingFormComponent implements OnInit {
  private readonly bookingService = inject(BookingService);

  readonly room = input.required<Room>();
  readonly date = input.required<string>();
  readonly prefill = input<{ startTime: string; endTime: string } | null>(null);
  readonly created = output<Booking>();
  readonly conflict = output<void>();
  readonly dismissed = output<void>();
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = new FormGroup(
    {
      title: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(200)]
      }),
      bookedBy: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(254)]
      }),
      startTime: new FormControl('09:00', {
        nonNullable: true,
        validators: Validators.required
      }),
      endTime: new FormControl('10:00', {
        nonNullable: true,
        validators: Validators.required
      })
    },
    { validators: bookingTimesValidator }
  );

  ngOnInit(): void {
    const prefill = this.prefill();
    if (prefill) {
      this.form.patchValue(prefill);
    }
  }

  async submit(): Promise<void> {
    this.error.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) {
      return;
    }

    const value = this.form.getRawValue();
    const startTime = cairoLocalToUtc(this.date(), value.startTime);
    const endTime = cairoLocalToUtc(this.date(), value.endTime);
    if (!startTime || !endTime) {
      this.error.set('Choose valid Cairo times for the selected date.');
      return;
    }
    if (Date.parse(startTime) < Date.now()) {
      this.error.set('Start time must not be in the past.');
      return;
    }

    this.saving.set(true);
    try {
      const booking = await firstValueFrom(this.bookingService.createBooking({
        roomId: this.room().id,
        title: value.title.trim(),
        bookedBy: value.bookedBy.trim(),
        startTime,
        endTime
      }));
      this.created.emit(booking);
      this.form.reset({ title: '', bookedBy: '', startTime: '09:00', endTime: '10:00' });
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 409) {
        this.error.set('This time slot is no longer available. Review the refreshed schedule and choose another time.');
        this.conflict.emit();
      } else {
        this.error.set(apiErrorMessage(error));
      }
    } finally {
      this.saving.set(false);
    }
  }
}
