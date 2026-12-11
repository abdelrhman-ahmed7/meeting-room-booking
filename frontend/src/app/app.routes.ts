import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/rooms/rooms-page.component').then((module) => module.RoomsPageComponent)
  },
  { path: '**', redirectTo: '' }
];
