import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/rooms/rooms-list-page.component').then((module) => module.RoomsListPageComponent)
  },
  {
    path: 'rooms/available',
    loadComponent: () =>
      import('./features/rooms/available-rooms-page.component').then(
        (module) => module.AvailableRoomsPageComponent
      )
  },
  {
    path: 'rooms/:id',
    loadComponent: () =>
      import('./features/rooms/room-schedule-page.component').then(
        (module) => module.RoomSchedulePageComponent
      )
  },
  { path: '**', redirectTo: '' }
];
