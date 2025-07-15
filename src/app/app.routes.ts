import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./layout/main-layout/main-layout.component')
      .then(c => c.MainLayoutComponent),
  },
  {
    path: 'status',
    loadComponent: () => import('./shared/project-status/project-status.component')
      .then(c => c.ProjectStatusComponent),
  },
  {
    path: '**',
    redirectTo: '',
  }
];
