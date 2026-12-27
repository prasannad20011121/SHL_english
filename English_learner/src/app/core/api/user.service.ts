import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import type { ProfileUpdate, User } from '../models/user';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  updateProfile(update: ProfileUpdate): Observable<User> {
    return this.http.patch<{ user: User }>('/api/users/me', update).pipe(
      map((res) => res.user),
      tap((user) => this.auth.setUser(user)),
    );
  }
}
