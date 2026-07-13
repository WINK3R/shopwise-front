import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ShopwiseService } from './shopwise.service';
import { BusinessContextService } from './business-context.service';

describe('ShopwiseService', () => {
  let service: ShopwiseService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.setItem('shopwise.demo-account', '1');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ShopwiseService);
    http = TestBed.inject(HttpTestingController);
    TestBed.flushEffects();
    const initialRequests = http.match(() => true);
    initialRequests[0]?.flush(null, { status: 503, statusText: 'Offline' });
  });

  afterEach(() => {
    http.verify({ ignoreCancelled: true });
    localStorage.clear();
  });

  it('keeps useful demonstration data when the API is unavailable', () => {
    expect(service.clients().length).toBeGreaterThan(0);
    expect(service.appointments().length).toBeGreaterThan(0);
    expect(service.backendOnline()).toBe(false);
  });

  it('updates an appointment locally when the API is unavailable', () => {
    service.updateAppointmentStatus(2, 'HONORED');
    http.expectOne('/api/appointments/2/status').flush(null, { status: 503, statusText: 'Offline' });

    expect(service.appointments().find((appointment) => appointment.id === 2)?.status).toBe('HONORED');
  });

  it('creates a client locally when the API is unavailable', () => {
    const previousCount = service.clients().length;
    service.createClient({ businessId: 1, firstName: 'Zoé', lastName: 'Durand', email: 'zoe@example.fr', phone: '0611223344', active: true });
    http.expectOne('/api/clients').flush(null, { status: 503, statusText: 'Offline' });

    expect(service.clients().length).toBe(previousCount + 1);
    expect(service.clients().at(-1)?.firstName).toBe('Zoé');
  });

  it('replaces the visible data when the active commerce changes', () => {
    const context = TestBed.inject(BusinessContextService);
    context.selectBusiness(2);
    TestBed.flushEffects();
    const requests = http.match(() => true);
    requests[0]?.flush(null, { status: 503, statusText: 'Offline' });

    expect(service.clients()[0]?.firstName).toBe('Sarah');
    expect(service.clients().every((client) => client.businessId === 2)).toBe(true);
  });

  it('creates a service for the active commerce', () => {
    let created = false;
    service.createService({ name: 'Diagnostic', description: 'Premier échange', durationMinutes: 30, loyaltyPoints: 15, active: true })
      .subscribe((result) => created = Boolean(result));
    const request = http.expectOne('/api/services');
    expect(request.request.body.businessId).toBe(1);
    request.flush({ id: 9, businessId: 1, name: 'Diagnostic', description: 'Premier échange', durationMinutes: 30, loyaltyPoints: 15, active: true });

    expect(created).toBe(true);
    expect(service.services().some((item) => item.id === 9)).toBe(true);
  });

  it('returns null when a service cannot be created', () => {
    let result = true;
    service.createService({ name: 'Test', description: 'Test', durationMinutes: 10, loyaltyPoints: 0, active: true })
      .subscribe((created) => result = Boolean(created));
    http.expectOne('/api/services').flush(null, { status: 400, statusText: 'Invalid' });
    expect(result).toBe(false);
  });

  it('updates a client with the backend response', () => {
    const current = service.clients()[0]!;
    service.updateClient(current.id, { businessId: 1, firstName: 'Camille', lastName: 'Moreau', email: 'new@example.fr', phone: '0600000000', active: true });
    http.expectOne(`/api/clients/${current.id}`).flush({ ...current, email: 'new@example.fr' });
    expect(service.clients()[0]?.email).toBe('new@example.fr');
  });

  it('creates an appointment and resolves client and service labels', () => {
    service.createAppointment({ businessId: 0, clientId: 1, serviceId: 1, merchantId: 1, startsAt: '2026-07-20T09:00:00', comment: null });
    http.expectOne('/api/appointments').flush({ id: 50, businessId: 1, clientId: 1, serviceId: 1, merchantId: 1, startsAt: '2026-07-20T09:00:00', endsAt: '2026-07-20T09:45:00', status: 'SCHEDULED', comment: null, createdAt: '2026-07-13T09:00:00', updatedAt: '2026-07-13T09:00:00' });

    expect(service.appointments().some((item) => item.id === 50)).toBe(true);
    expect(service.clientName(1)).toContain('Camille');
    expect(service.clientName(999)).toBe('Client inconnu');
    expect(service.serviceById(1)?.name).toBeTruthy();
  });

  it('loads loyalty account and transaction history', () => {
    service.loadLoyalty(1);
    http.expectOne('/api/clients/1/loyalty').flush({ id: 1, clientId: 1, pointsBalance: 300, updatedAt: '2026-07-13T10:00:00' });
    http.expectOne('/api/clients/1/loyalty/transactions').flush([{ id: 20, appointmentId: null, type: 'ADJUSTMENT', pointsDelta: 10, reason: 'Bonus', transactionDate: '2026-07-13T10:00:00' }]);

    expect(service.loyalty()[1]?.pointsBalance).toBe(300);
    expect(service.transactions()[1]?.[0]?.reason).toBe('Bonus');
  });

  it('uses a local customer account only when the API is unavailable', () => {
    let clientId: number | null = null;
    service.login(service.clients()[0]!.email, 'demo').subscribe((account) => clientId = account?.clientId ?? null);
    http.expectOne('/api/customer-accounts/login').flush(null, { status: 503, statusText: 'Offline' });
    expect(clientId).toBe(1);
  });
});
