import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BusinessContextService } from './business-context.service';
import { OrganizationService } from './organization.service';

describe('OrganizationService', () => {
  let organization: OrganizationService;
  let context: BusinessContextService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.setItem('shopwise.demo-account', '1');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    organization = TestBed.inject(OrganizationService);
    context = TestBed.inject(BusinessContextService);
    http = TestBed.inject(HttpTestingController);
    TestBed.flushEffects();
  });

  afterEach(() => {
    http.verify({ ignoreCancelled: true });
    localStorage.clear();
  });

  it('loads and normalizes the members and invitations of the active business', () => {
    organization.loadTeam();
    http.expectOne('/api/businesses/1/members').flush([{
      id: 8, businessId: 1, businessName: 'Chez Marie', accountId: 8,
      firstName: 'Nora', lastName: 'Simon', email: 'nora@example.fr', role: 'STAFF', active: true,
    }]);
    http.expectOne('/api/businesses/1/invitations').flush([]);

    expect(organization.currentMembers()[0]?.business.name).toBe('Chez Marie');
    expect(organization.currentInvitations()).toEqual([]);
  });

  it('creates a business and selects it', () => {
    organization.createBusiness({ name: 'Le Local', email: 'hello@local.fr', phone: '0102030405', active: true });
    http.expectOne('/api/businesses').flush({ id: 7, name: 'Le Local', email: 'hello@local.fr', phone: '0102030405', active: true });

    expect(context.activeBusinessId()).toBe(7);
    expect(context.activeMembership()?.role).toBe('OWNER');
  });

  it('adds an invitation returned by the API', () => {
    organization.invite('lea@example.fr', 'MANAGER');
    http.expectOne('/api/businesses/1/invitations').flush({
      id: 9, businessId: 1, email: 'lea@example.fr', role: 'MANAGER', status: 'PENDING',
      expiresAt: '2026-07-20T10:00:00', invitedBy: 1,
    });

    expect(organization.currentInvitations()[0]?.email).toBe('lea@example.fr');
  });

  it('updates a member role', () => {
    organization.updateRole(4, 'MANAGER');
    http.expectOne('/api/businesses/1/members/4').flush(null, { status: 503, statusText: 'Offline' });

    expect(organization.currentMembers().find((member) => member.id === 4)?.role).toBe('MANAGER');
  });
});
