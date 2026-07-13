import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, finalize, map, Observable, of, tap, timeout } from 'rxjs';
import { BusinessMembership, MerchantSession } from './models';

const API_URL = '/api';
const DEMO_SESSION_KEY = 'shopwise.demo-account';

@Injectable({ providedIn: 'root' })
export class MerchantAuthService {
  private readonly http = inject(HttpClient);

  readonly session = signal<MerchantSession | null>(null);
  readonly demoMode = signal(false);
  readonly loading = signal(true);
  readonly authenticated = computed(() => this.session() !== null);
  readonly account = computed(() => this.session()?.account ?? null);

  constructor() {
    const demoAccount = localStorage.getItem(DEMO_SESSION_KEY);
    if (demoAccount) {
      this.session.set(demoSession(Number(demoAccount)));
      this.demoMode.set(true);
      this.loading.set(false);
      return;
    }

    this.http
      .get<ApiMerchantSession | MerchantSession>(`${API_URL}/merchant-auth/session`, { withCredentials: true })
      .pipe(timeout(1800), map(normalizeSession), catchError(() => of(null)), finalize(() => this.loading.set(false)))
      .subscribe((session) => this.session.set(session));
  }

  login(email: string, password: string): Observable<MerchantSession | null> {
    this.loading.set(true);
    const fallback = demoLogin(email, password);
    return this.http
      .post<ApiMerchantSession | MerchantSession>(`${API_URL}/merchant-auth/login`, { email, password }, { withCredentials: true })
      .pipe(
        map(normalizeSession),
        timeout(3000),
        catchError((error: HttpErrorResponse) => of(error.status === 0 || error.status >= 500 ? fallback : null)),
        tap((session) => {
          this.session.set(session);
          this.demoMode.set(Boolean(session && session === fallback));
          if (session && session === fallback) localStorage.setItem(DEMO_SESSION_KEY, String(session.account.id));
        }),
        finalize(() => this.loading.set(false)),
      );
  }

  logout(): void {
    this.http
      .post<void>(`${API_URL}/merchant-auth/logout`, {}, { withCredentials: true })
      .pipe(catchError(() => of(undefined)))
      .subscribe();
    localStorage.removeItem(DEMO_SESSION_KEY);
    localStorage.removeItem('shopwise.active-business');
    this.demoMode.set(false);
    this.session.set(null);
  }

  updateSession(session: MerchantSession): void {
    this.session.set(session);
  }
}

interface ApiMerchantSession {
  account: MerchantSession['account'];
  businesses: Array<Omit<BusinessMembership, 'business'> & { businessName: string }>;
}

function normalizeSession(response: ApiMerchantSession | MerchantSession): MerchantSession {
  if ('memberships' in response) return response;
  return {
    account: response.account,
    memberships: response.businesses.map((membership) => ({
      ...membership,
      business: { id: membership.businessId, name: membership.businessName, email: '', phone: '', active: true },
    })),
  };
}

function demoLogin(email: string, password: string): MerchantSession | null {
  if (password !== 'demo') return null;
  if (email.toLowerCase() === 'marie@shopwise.fr') return demoSession(1);
  if (email.toLowerCase() === 'lucas@shopwise.fr') return demoSession(2);
  return null;
}

function demoSession(accountId: number): MerchantSession {
  const businesses = [
    { id: 1, name: 'Chez Marie', email: 'contact@chez-marie.fr', phone: '01 42 36 18 90', active: true },
    { id: 2, name: 'Atelier Marais', email: 'bonjour@atelier-marais.fr', phone: '01 48 87 12 44', active: true },
    { id: 3, name: 'Le Comptoir Bastille', email: 'hello@comptoir-bastille.fr', phone: '01 43 56 92 10', active: true },
  ];
  const marie = {
    account: { id: 1, firstName: 'Marie', lastName: 'Dupont', email: 'marie@shopwise.fr', active: true, lastLogin: new Date().toISOString() },
    memberships: [
      { id: 1, businessId: 1, accountId: 1, role: 'OWNER' as const, active: true, business: businesses[0] },
      { id: 2, businessId: 2, accountId: 1, role: 'OWNER' as const, active: true, business: businesses[1] },
      { id: 3, businessId: 3, accountId: 1, role: 'MANAGER' as const, active: true, business: businesses[2] },
    ],
  };
  if (accountId === 1) return marie;
  return {
    account: { id: 2, firstName: 'Lucas', lastName: 'Martin', email: 'lucas@shopwise.fr', active: true, lastLogin: new Date().toISOString() },
    memberships: [{ id: 4, businessId: 1, accountId: 2, role: 'STAFF', active: true, business: businesses[0] }],
  };
}
