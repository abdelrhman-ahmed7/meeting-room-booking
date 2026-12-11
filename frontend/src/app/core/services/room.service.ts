import { HttpClient } from '@angular/common/http';
import { HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { API_BASE_URL } from '../api-base-url.token';
import { Room } from '../models/room.model';

@Injectable({ providedIn: 'root' })
export class RoomService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  getRooms(): Observable<Room[]> {
    return this.http.get<Room[]>(`${this.apiBaseUrl}/rooms`);
  }

  getAvailableRooms(startTime: string, endTime: string, minCapacity: number): Observable<Room[]> {
    const params = new HttpParams()
      .set('startTime', startTime)
      .set('endTime', endTime)
      .set('minCapacity', minCapacity);
    return this.http.get<Room[]>(`${this.apiBaseUrl}/rooms/available`, { params });
  }
}
