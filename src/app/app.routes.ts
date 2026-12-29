import { Routes } from '@angular/router';

import { signedInGuard, signedOutGuard } from './auth/auth';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Sign in - TaskFlow',
    canActivate: [signedOutGuard],
    loadComponent: () => import('./auth/login').then((m) => m.Login),
  },
  {
    path: '',
    canActivate: [signedInGuard],
    loadComponent: () => import('./layout/layout').then((m) => m.Layout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Dashboard - TaskFlow',
        loadComponent: () => import('./dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'backlog',
        title: 'Backlog - TaskFlow',
        loadComponent: () => import('./backlogs/backlog').then((m) => m.BacklogPage),
      },
      {
        path: 'board',
        title: 'Board - TaskFlow',
        loadComponent: () => import('./sprints/board').then((m) => m.BoardPage),
      },
      {
        path: 'tasks',
        title: 'All tasks - TaskFlow',
        loadComponent: () => import('./tasks/task-list').then((m) => m.TaskListPage),
      },
      {
        path: 'people',
        title: 'People - TaskFlow',
        loadComponent: () => import('./users/people').then((m) => m.PeoplePage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
