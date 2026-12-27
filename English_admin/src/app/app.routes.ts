import type { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guards';

/**
 * No role checks are needed here: the server only starts an admin-app session for admins, and
 * checks the role again on every admin API call.
 */
export const routes: Routes = [
  // Must come first: the layouts below also match an empty path, and would show without a page.
  { path: '', pathMatch: 'full', redirectTo: 'questions' },
  {
    // Login and password pages share the split-screen auth layout.
    path: '',
    loadComponent: () =>
      import('./features/auth/auth-layout/auth-layout').then((m) => m.AuthLayout),
    children: [
      {
        path: 'login',
        canActivate: [guestGuard],
        title: 'Log in',
        loadComponent: () => import('./features/auth/login/login').then((m) => m.LoginPage),
      },
      {
        path: 'forgot-password',
        canActivate: [guestGuard],
        title: 'Forgot password',
        loadComponent: () =>
          import('./features/auth/forgot-password/forgot-password').then(
            (m) => m.ForgotPasswordPage,
          ),
      },
      {
        path: 'reset-password',
        title: 'Set a new password',
        loadComponent: () =>
          import('./features/auth/reset-password/reset-password').then((m) => m.ResetPasswordPage),
      },
    ],
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell/shell').then((m) => m.Shell),
    children: [
      {
        path: 'questions',
        title: 'Question bank',
        loadComponent: () =>
          import('./features/questions/admin-questions').then((m) => m.AdminQuestionsPage),
      },
      {
        path: 'users',
        title: 'Users',
        loadComponent: () => import('./features/users/admin-users').then((m) => m.AdminUsersPage),
      },
      {
        path: 'account',
        title: 'Account',
        loadComponent: () => import('./features/account/account').then((m) => m.AccountPage),
      },
    ],
  },
  {
    path: '**',
    title: 'Page not found',
    loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFoundPage),
  },
];
