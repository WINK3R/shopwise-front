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
});
