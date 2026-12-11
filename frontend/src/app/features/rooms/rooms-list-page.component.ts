import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { apiErrorMessage } from '../../core/api-error';
import { Room } from '../../core/models/room.model';
import { RoomService } from '../../core/services/room.service';
import { StatusBannerComponent } from '../../shared/components/status-banner.component';

@Component({
  selector: 'app-rooms-list-page',
  imports: [RouterLink, StatusBannerComponent],
  templateUrl: './rooms-list-page.component.html',
  styleUrl: './rooms-list-page.component.scss'
})
export class RoomsListPageComponent implements OnInit {
  private readonly roomService = inject(RoomService);

  readonly rooms = signal<Room[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    void this.loadRooms();
  }

  async loadRooms(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.rooms.set(await firstValueFrom(this.roomService.getRooms()));
    } catch (error) {
      this.error.set(apiErrorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}
