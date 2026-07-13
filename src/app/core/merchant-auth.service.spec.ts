import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BusinessContextService } from './business-context.service';
import { MerchantAuthService } from './merchant-auth.service';

describe('Merchant authentication and business context', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify({ ignoreCancelled: true });
    localStorage.clear();
  });

  it('opens a demonstration session when the API is unavailable', () => {
    const auth = TestBed.inject(MerchantAuthService);
    http.expectOne('/api/merchant-auth/session').flush(null, { status: 401, statusText: 'Unauthorized' });

    let authenticated = false;
    auth.login('marie@shopwise.fr', 'demo').subscribe((session) => authenticated = Boolean(session));
    http.expectOne('/api/merchant-auth/login').flush(null, { status: 503, statusText: 'Offline' });

    expect(authenticated).toBe(true);
    expect(auth.demoMode()).toBe(true);
    expect(auth.session()?.memberships.length).toBe(3);
  });

  it('selects only a commerce accessible to the connected account', () => {
    localStorage.setItem('shopwise.demo-account', '1');
    const context = TestBed.inject(BusinessContextService);
    TestBed.flushEffects();

    context.selectBusiness(2);
    expect(context.activeBusiness()?.name).toBe('Atelier Marais');
    context.selectBusiness(999);
    expect(context.activeBusinessId()).toBe(2);
  });

  it('normalizes a real backend session and logs out', () => {
    const auth = TestBed.inject(MerchantAuthService);
    http.expectOne('/api/merchant-auth/session').flush({
      account: { id: 1, firstName: 'Marie', lastName: 'Dupont', email: 'owner@shopwise.local', active: true, lastLogin: null },
      businesses: [{ id: 1, businessId: 1, businessName: 'Chez Marie', accountId: 1, firstName: 'Marie', lastName: 'Dupont', email: 'owner@shopwise.local', role: 'OWNER', active: true }],
    });
    expect(auth.session()?.memberships[0]?.business.name).toBe('Chez Marie');

    auth.logout();
    http.expectOne('/api/merchant-auth/logout').flush({});
    expect(auth.authenticated()).toBe(false);
  });

  it('does not replace an authentication refusal with demo data', () => {
    const auth = TestBed.inject(MerchantAuthService);
    http.expectOne('/api/merchant-auth/session').flush(null, { status: 401, statusText: 'Unauthorized' });
    let result = true;
    auth.login('unknown@example.fr', 'wrong').subscribe((session) => result = Boolean(session));
    http.expectOne('/api/merchant-auth/login').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(result).toBe(false);
    expect(auth.demoMode()).toBe(false);
  });
});
