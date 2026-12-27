import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideIcons } from '@ng-icons/core';
import { firstValueFrom } from 'rxjs';
import { routes } from './app.routes';
import { AuthService } from './core/auth/auth.service';
import { APP_ICONS } from './core/icons';
import { authResponse } from './core/testing/fixtures';

describe('admin routes', () => {
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter(routes),
        provideIcons(APP_ICONS),
      ],
    });
    router = TestBed.inject(Router);
  });

  it('opens the login page at the plain address when logged out', async () => {
    await router.navigateByUrl('/');
    expect(router.url).toBe('/login?returnUrl=%2Fquestions');
  });

  it('opens the question bank at the plain address when logged in', async () => {
    const login = firstValueFrom(
      TestBed.inject(AuthService).login('ravi@example.com', 'secret123'),
    );
    TestBed.inject(HttpTestingController).expectOne('/api/admin/auth/login').flush(authResponse());
    await login;
    await router.navigateByUrl('/');
    expect(router.url).toBe('/questions');
  });

  it('has no sign-up or practice pages', () => {
    expect(JSON.stringify(routes)).not.toMatch(/register|practice|voice-test|mic-check/);
  });
});
