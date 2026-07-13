import { HttpClient, HttpParams } from '@angular/common/http';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { catchError, forkJoin, Observable, of, tap, timeout } from 'rxjs';
import {
  Appointment,
  AppointmentRequest,
  AppointmentStatus,
  Client,
  ClientRequest,
  CustomerAccount,
  LoyaltyAccount,
  LoyaltyTransaction,
  ShopService,
} from './models';
import { BusinessContextService } from './business-context.service';
import { MerchantAuthService } from './merchant-auth.service';

const API_URL = '/api';

@Injectable({ providedIn: 'root' })
export class ShopwiseService {
  private readonly http = inject(HttpClient);
  private readonly context = inject(BusinessContextService);
  private readonly auth = inject(MerchantAuthService);
  private readonly monday = startOfWeek(new Date());

  readonly clients = signal<Client[]>([]);
  readonly services = signal<ShopService[]>([]);
  readonly appointments = signal<Appointment[]>([]);
  readonly transactions = signal<Record<number, LoyaltyTransaction[]>>({});
  readonly loyalty = signal<Record<number, LoyaltyAccount>>({});
  readonly backendOnline = signal(false);
  readonly loading = signal(true);
  readonly activeAppointments = computed(() =>
    this.appointments().filter((appointment) => appointment.status !== 'CANCELED'),
  );

  constructor() {
    effect((onCleanup) => {
      const businessId = this.context.activeBusinessId() ?? 1;
      this.loading.set(true);
      this.backendOnline.set(false);
      const useDemo = this.auth.demoMode() || !this.auth.authenticated();
      this.clients.set(useDemo ? demoClients(this.monday, businessId) : []);
      this.services.set(useDemo ? demoServices(businessId) : []);
      this.appointments.set(useDemo ? demoAppointments(this.monday, businessId) : []);
      this.transactions.set(useDemo ? demoTransactions(this.monday) : {});
      this.loyalty.set(useDemo ? demoLoyalty(this.monday) : {});

      const params = new HttpParams().set('businessId', businessId);
      const subscription = forkJoin({
        clients: this.http.get<Client[]>(`${API_URL}/clients`, { params, withCredentials: true }),
        services: this.http.get<ShopService[]>(`${API_URL}/services`, { params, withCredentials: true }),
        appointments: this.http.get<Appointment[]>(`${API_URL}/appointments`, { params, withCredentials: true }),
      })
        .pipe(
          timeout(3000),
          tap(({ clients, services, appointments }) => {
            this.clients.set(clients);
            this.services.set(services);
            this.appointments.set(appointments);
            this.backendOnline.set(true);
          }),
          catchError(() => of(null)),
        )
        .subscribe(() => this.loading.set(false));
      onCleanup(() => subscription.unsubscribe());
    });
  }

  clientName(clientId: number): string {
    const client = this.clients().find((item) => item.id === clientId);
    return client ? `${client.firstName} ${client.lastName}` : 'Client inconnu';
  }

  serviceById(serviceId: number): ShopService | undefined {
    return this.services().find((item) => item.id === serviceId);
  }

  createService(request: Omit<ShopService, 'id' | 'businessId'>): Observable<ShopService | null> {
    const businessId = this.context.activeBusinessId();
    if (!businessId) return of(null);
    return this.http
      .post<ShopService>(`${API_URL}/services`, { ...request, businessId }, { withCredentials: true })
      .pipe(tap((service) => this.services.update((items) => [...items, service])), catchError(() => of(null)));
  }

  createClient(request: ClientRequest): void {
    const businessId = this.context.activeBusinessId();
    if (!businessId) return;
    request = { ...request, businessId };
    this.http
      .post<Client>(`${API_URL}/clients`, request)
      .pipe(catchError(() => of(localClient(request, this.clients()))))
      .subscribe((client) => this.clients.update((items) => [...items, client]));
  }

  updateClient(id: number, request: ClientRequest): void {
    this.http
      .put<Client>(`${API_URL}/clients/${id}`, request)
      .pipe(
        catchError(() =>
          of({
            ...this.clients().find((item) => item.id === id)!,
            ...request,
            updatedAt: new Date().toISOString().slice(0, 19),
          }),
        ),
      )
      .subscribe((updated) =>
        this.clients.update((items) => items.map((item) => (item.id === id ? updated : item))),
      );
  }

  createAppointment(request: AppointmentRequest): void {
    const businessId = this.context.activeBusinessId();
    if (!businessId) return;
    request = { ...request, businessId };
    const service = this.serviceById(request.serviceId);
    const fallback = localAppointment(request, service?.durationMinutes ?? 30, this.appointments());
    this.http
      .post<Appointment>(`${API_URL}/appointments`, request)
      .pipe(catchError(() => of(fallback)))
      .subscribe((appointment) =>
        this.appointments.update((items) => [...items, appointment].sort(byStartDate)),
      );
  }

  updateAppointmentStatus(id: number, status: AppointmentStatus): void {
    this.http
      .patch<Appointment>(`${API_URL}/appointments/${id}/status`, { status })
      .pipe(
        catchError(() => {
          const current = this.appointments().find((item) => item.id === id)!;
          return of({ ...current, status, updatedAt: new Date().toISOString().slice(0, 19) });
        }),
      )
      .subscribe((updated) => {
        this.appointments.update((items) => items.map((item) => (item.id === id ? updated : item)));
        if (status === 'HONORED') this.applyEarnedPoints(updated);
      });
  }

  loadLoyalty(clientId: number): void {
    forkJoin({
      account: this.http.get<LoyaltyAccount>(`${API_URL}/clients/${clientId}/loyalty`),
      transactions: this.http.get<LoyaltyTransaction[]>(
        `${API_URL}/clients/${clientId}/loyalty/transactions`,
      ),
    })
      .pipe(catchError(() => of(null)))
      .subscribe((result) => {
        if (!result) return;
        this.loyalty.update((accounts) => ({ ...accounts, [clientId]: result.account }));
        this.transactions.update((items) => ({ ...items, [clientId]: result.transactions }));
      });
  }

  login(email: string, passwordHash: string) {
    const fallbackClient = this.clients().find((client) => client.email === email);
    const fallback: CustomerAccount | null = fallbackClient
      ? { id: fallbackClient.id, clientId: fallbackClient.id, active: true, lastLogin: new Date().toISOString() }
      : null;
    return this.http
      .post<CustomerAccount>(`${API_URL}/customer-accounts/login`, { email, passwordHash })
      .pipe(catchError(() => of(fallback)));
  }

  private applyEarnedPoints(appointment: Appointment): void {
    const service = this.serviceById(appointment.serviceId);
    const points = service?.loyaltyPoints ?? 0;
    const existing = this.transactions()[appointment.clientId] ?? [];
    if (!points || existing.some((item) => item.appointmentId === appointment.id)) return;

    const transaction: LoyaltyTransaction = {
      id: Math.max(0, ...Object.values(this.transactions()).flat().map((item) => item.id)) + 1,
      appointmentId: appointment.id,
      type: 'EARNED',
      pointsDelta: points,
      reason: `Rendez-vous honoré · ${service?.name ?? 'Prestation'}`,
      transactionDate: new Date().toISOString().slice(0, 19),
    };
    this.transactions.update((items) => ({
      ...items,
      [appointment.clientId]: [transaction, ...existing],
    }));
    this.loyalty.update((accounts) => ({
      ...accounts,
      [appointment.clientId]: {
        id: accounts[appointment.clientId]?.id ?? appointment.clientId,
        clientId: appointment.clientId,
        pointsBalance: (accounts[appointment.clientId]?.pointsBalance ?? 0) + points,
        updatedAt: transaction.transactionDate,
      },
    }));
  }
}

function startOfWeek(date: Date): Date {
  const result = new Date(date);
  const day = result.getDay() || 7;
  result.setDate(result.getDate() - day + 1);
  result.setHours(0, 0, 0, 0);
  return result;
}

function atDay(monday: Date, day: number, hour: number, minute = 0): string {
  const date = new Date(monday);
  date.setDate(monday.getDate() + day);
  date.setHours(hour, minute, 0, 0);
  return localIso(date);
}

function localIso(date: Date): string {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 19);
}

function demoClients(monday: Date, businessId: number): Client[] {
  const created = atDay(monday, -100, 10);
  const names = businessId === 2
    ? [['Sarah', 'Collet'], ['Mehdi', 'Aït'], ['Julie', 'Roux'], ['Paul', 'Garnier'], ['Nina', 'Henry'], ['Adam', 'Renard']]
    : businessId === 3
      ? [['Anna', 'Lopez'], ['Louis', 'Caron'], ['Maya', 'Philippe'], ['Émile', 'Marchand'], ['Jade', 'Dumas'], ['Liam', 'Faure']]
      : [['Camille', 'Moreau'], ['Thomas', 'Leroy'], ['Inès', 'Bernard'], ['Hugo', 'Petit'], ['Léa', 'Robert'], ['Noah', 'Richard']];
  return [
    { id: 1, businessId, firstName: names[0][0], lastName: names[0][1], email: `${names[0][0]}.${names[0][1]}@exemple.fr`.toLowerCase(), phone: '06 12 48 39 27', active: true, createdAt: created, updatedAt: created },
    { id: 2, businessId, firstName: names[1][0], lastName: names[1][1], email: `${names[1][0]}.${names[1][1]}@exemple.fr`.toLowerCase(), phone: '06 83 21 55 04', active: true, createdAt: created, updatedAt: created },
    { id: 3, businessId, firstName: names[2][0], lastName: names[2][1], email: `${names[2][0]}.${names[2][1]}@exemple.fr`.toLowerCase(), phone: '07 66 30 18 92', active: true, createdAt: created, updatedAt: created },
    { id: 4, businessId, firstName: names[3][0], lastName: names[3][1], email: `${names[3][0]}.${names[3][1]}@exemple.fr`.toLowerCase(), phone: '06 44 09 72 11', active: true, createdAt: created, updatedAt: created },
    { id: 5, businessId, firstName: names[4][0], lastName: names[4][1], email: `${names[4][0]}.${names[4][1]}@exemple.fr`.toLowerCase(), phone: '07 15 88 26 63', active: true, createdAt: created, updatedAt: created },
    { id: 6, businessId, firstName: names[5][0], lastName: names[5][1], email: `${names[5][0]}.${names[5][1]}@exemple.fr`.toLowerCase(), phone: '06 75 13 42 08', active: true, createdAt: created, updatedAt: created },
  ];
}

function demoServices(businessId: number): ShopService[] {
  return [
    { id: 1, businessId, name: 'Conseil personnalisé', description: 'Séance de conseil en boutique', durationMinutes: 45, loyaltyPoints: 25, active: true },
    { id: 2, businessId, name: 'Retrait de commande', description: 'Préparation et remise de commande', durationMinutes: 30, loyaltyPoints: 10, active: true },
    { id: 3, businessId, name: 'Atelier découverte', description: 'Atelier découverte des produits', durationMinutes: 60, loyaltyPoints: 40, active: true },
  ];
}

function demoAppointments(monday: Date, businessId: number): Appointment[] {
  const services = demoServices(businessId);
  const rows: Array<[number, number, number, number, number, AppointmentStatus]> = [
    [1, 1, 1, 0, 9, 'HONORED'], [2, 2, 2, 0, 10, 'SCHEDULED'], [3, 3, 3, 0, 14, 'SCHEDULED'],
    [4, 4, 1, 1, 9, 'SCHEDULED'], [5, 5, 2, 1, 11, 'CANCELED'], [6, 1, 3, 1, 15, 'SCHEDULED'],
    [7, 6, 2, 2, 10, 'SCHEDULED'], [8, 3, 1, 2, 14, 'SCHEDULED'], [9, 2, 3, 3, 9, 'SCHEDULED'],
    [10, 5, 1, 3, 13, 'SCHEDULED'], [11, 4, 2, 4, 10, 'SCHEDULED'], [12, 6, 3, 4, 15, 'SCHEDULED'],
  ];
  return rows.map(([id, clientId, serviceId, day, hour, status]) => {
    const startsAt = atDay(monday, day, hour, id % 2 ? 0 : 30);
    const ends = new Date(startsAt);
    ends.setMinutes(ends.getMinutes() + (services.find((service) => service.id === serviceId)?.durationMinutes ?? 30));
    return { id, businessId, clientId, serviceId, merchantId: 1, startsAt, endsAt: localIso(ends), status, comment: id === 3 ? 'Prévoir un emballage cadeau' : null, createdAt: atDay(monday, -7, 9), updatedAt: atDay(monday, -1, 9) };
  });
}

function demoLoyalty(monday: Date): Record<number, LoyaltyAccount> {
  return {
    1: { id: 1, clientId: 1, pointsBalance: 185, updatedAt: atDay(monday, 0, 10) },
    2: { id: 2, clientId: 2, pointsBalance: 80, updatedAt: atDay(monday, -4, 12) },
    3: { id: 3, clientId: 3, pointsBalance: 240, updatedAt: atDay(monday, -9, 11) },
    4: { id: 4, clientId: 4, pointsBalance: 45, updatedAt: atDay(monday, -12, 16) },
    5: { id: 5, clientId: 5, pointsBalance: 120, updatedAt: atDay(monday, -15, 10) },
    6: { id: 6, clientId: 6, pointsBalance: 65, updatedAt: atDay(monday, -18, 9) },
  };
}

function demoTransactions(monday: Date): Record<number, LoyaltyTransaction[]> {
  return {
    1: [
      { id: 1, appointmentId: 1, type: 'EARNED', pointsDelta: 25, reason: 'Rendez-vous honoré · Conseil personnalisé', transactionDate: atDay(monday, 0, 10) },
      { id: 2, appointmentId: null, type: 'REDEEMED', pointsDelta: -50, reason: 'Bon d’achat de 5 €', transactionDate: atDay(monday, -4, 12) },
      { id: 3, appointmentId: 21, type: 'EARNED', pointsDelta: 40, reason: 'Rendez-vous honoré · Atelier découverte', transactionDate: atDay(monday, -9, 11) },
      { id: 4, appointmentId: 18, type: 'EARNED', pointsDelta: 25, reason: 'Rendez-vous honoré · Conseil personnalisé', transactionDate: atDay(monday, -16, 15) },
    ],
  };
}

function localClient(request: ClientRequest, clients: Client[]): Client {
  const now = new Date().toISOString().slice(0, 19);
  return { ...request, id: Math.max(0, ...clients.map((client) => client.id)) + 1, createdAt: now, updatedAt: now };
}

function localAppointment(request: AppointmentRequest, duration: number, appointments: Appointment[]): Appointment {
  const end = new Date(request.startsAt);
  end.setMinutes(end.getMinutes() + duration);
  const now = new Date().toISOString().slice(0, 19);
  return { ...request, id: Math.max(0, ...appointments.map((item) => item.id)) + 1, endsAt: localIso(end), status: 'SCHEDULED', createdAt: now, updatedAt: now };
}

function byStartDate(a: Appointment, b: Appointment): number {
  return a.startsAt.localeCompare(b.startsAt);
}
