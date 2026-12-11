import { Component, input, output } from '@angular/core';

import { Booking } from '../../core/models/booking.model';
import { cairoTime } from '../../shared/validators/cairo-date-time';

@Component({
  selector: 'app-booking-list',
  templateUrl: './booking-list.component.html',
  styleUrl: './booking-list.component.scss'
})
export class BookingListComponent {
  readonly bookings = input.required<Booking[]>();
  readonly deletingId = input<number | null>(null);
  readonly cancel = output<Booking>();

  readonly cairoTime = cairoTime;
}
