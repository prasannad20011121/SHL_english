import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { UiIcon } from '../../ui/icon/icon';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink, UiIcon],
  template: `
    <main class="nf">
      <div class="tile tile--sky nf__card rise">
        <ui-icon name="lucideCompass" size="56px" />
        <p class="eyebrow">Error 404</p>
        <h1 class="display">This page wandered off.</h1>
        <p class="nf__text">The link may be old, or the page has moved.</p>
        <a class="btn btn--primary" [routerLink]="loggedIn() ? '/questions' : '/login'">
          {{ loggedIn() ? 'Back to the question bank' : 'Go to log in' }}
        </a>
      </div>
    </main>
  `,
  styles: `
    .nf {
      display: grid;
      place-items: center;
      min-height: 100dvh;
      padding: 24px 16px;
    }

    .nf__card {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      max-width: 520px;
      padding: 36px 28px;
      text-align: center;
    }

    .nf__text {
      margin-bottom: 14px;
    }
  `,
})
export class NotFoundPage {
  protected readonly loggedIn = inject(AuthService).isLoggedIn;
}
