import { Routes } from '@angular/router';

import { signedInGuard, signedOutGuard } from './core/auth';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Sign in - TaskFlow',
    canActivate: [signedOutGuard],
    loadComponent: () => import('./features/login').then((m) => m.Login),
  },
  {
    path: '',
    canActivate: [signedInGuard],
    loadComponent: () => import('./features/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Dashboard - TaskFlow',
        loadComponent: () => import('./features/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'backlog',
        title: 'Backlog - TaskFlow',
        loadComponent: () => import('./features/backlog').then((m) => m.BacklogPage),
      },
      {
        path: 'board',
        title: 'Board - TaskFlow',
        loadComponent: () => import('./features/board').then((m) => m.BoardPage),
      },
      {
        path: 'tasks',
        title: 'All tasks - TaskFlow',
        loadComponent: () => import('./features/task-list').then((m) => m.TaskListPage),
      },
      {
        path: 'people',
        title: 'People - TaskFlow',
        loadComponent: () => import('./features/people').then((m) => m.PeoplePage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
