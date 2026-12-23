import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Planificar viaje · Metropolitano',
    loadComponent: () => import('./features/planner/planner.page').then((m) => m.PlannerPage),
  },
  {
    path: 'red',
    title: 'Red de rutas · Metropolitano',
    loadComponent: () => import('./features/network/network.page').then((m) => m.NetworkPage),
  },
  { path: '**', redirectTo: '' },
];
