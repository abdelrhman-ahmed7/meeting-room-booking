import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/rooms/rooms-list-page.component').then((module) => module.RoomsListPageComponent)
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
