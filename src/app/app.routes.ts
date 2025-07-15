import { Routes } from '@angular/router';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';
import { ProjectStatusComponent } from './shared/project-status/project-status.component';

export const routes: Routes = [
  {
    path: '',
    component: MainLayoutComponent,
  },
  {
    path: 'status',
    component: ProjectStatusComponent,
  },
  {
    path: '**',
    redirectTo: '',
  }
];
