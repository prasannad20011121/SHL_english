import { BreakpointObserver } from '@angular/cdk/layout';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import type { AppIcon } from '../../core/icons';
import { ThemeService } from '../../core/theme/theme.service';
import { APP_NAME } from '../../core/title-strategy';
import { UiAvatar } from '../../ui/avatar/avatar';
import { UiIcon } from '../../ui/icon/icon';

interface NavItem {
  label: string;
  short: string;
  icon: AppIcon;
  link: string;
}

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    CdkMenu,
    CdkMenuItem,
    CdkMenuTrigger,
    UiAvatar,
    UiIcon,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  private readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);

  protected readonly appName = APP_NAME;
  protected readonly user = this.auth.user;
  protected readonly firstName = computed(() => this.user()?.name.split(/\s+/)[0] ?? '');

  protected readonly isHandset = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 959.98px)')
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );

  /** The desktop sidebar and the phone bottom bar show the same pages. */
  protected readonly nav: NavItem[] = [
    { label: 'Question bank', short: 'Questions', icon: 'lucideBookOpen', link: '/questions' },
    { label: 'Users', short: 'Users', icon: 'lucideUsers', link: '/users' },
    { label: 'Account', short: 'Account', icon: 'lucideUser', link: '/account' },
  ];

  protected logout(): void {
    this.auth.logout().subscribe();
  }
}
