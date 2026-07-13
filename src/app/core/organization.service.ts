import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, EMPTY, of, timeout } from 'rxjs';
import { Business, BusinessMembership, MerchantInvitation, MerchantRole } from './models';
import { BusinessContextService } from './business-context.service';
import { MerchantAuthService } from './merchant-auth.service';

const API_URL = '/api';

@Injectable({ providedIn: 'root' })
export class OrganizationService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(MerchantAuthService);
  private readonly context = inject(BusinessContextService);
  readonly members = signal<Record<number, BusinessMembership[]>>(this.auth.demoMode() ? demoMembers() : {});
  readonly invitations = signal<Record<number, MerchantInvitation[]>>(this.auth.demoMode() ? demoInvitations() : {});
  readonly currentMembers = computed(() => this.members()[this.context.activeBusinessId() ?? 0] ?? []);
  readonly currentInvitations = computed(() => this.invitations()[this.context.activeBusinessId() ?? 0] ?? []);

  loadTeam(): void {
    const businessId = this.context.activeBusinessId();
    if (!businessId) return;
    if (this.auth.demoMode() && !this.members()[businessId]) {
      const seededMembers = businessId === 1 ? (demoMembers()[1] ?? []) : (this.context.activeMembership() ? [this.context.activeMembership()!] : []);
      this.members.update((items) => ({ ...items, [businessId]: seededMembers }));
      this.invitations.update((items) => ({ ...items, [businessId]: businessId === 1 ? (demoInvitations()[1] ?? []) : [] }));
    }
    this.http.get<Array<BusinessMembership | ApiMembership>>(`${API_URL}/businesses/${businessId}/members`, { withCredentials: true })
      .pipe(timeout(3000), catchError(() => of(null)))
      .subscribe((members) => { if (members) this.members.update((items) => ({ ...items, [businessId]: members.map(normalizeMembership) })); });
    this.http.get<MerchantInvitation[]>(`${API_URL}/businesses/${businessId}/invitations`, { withCredentials: true })
      .pipe(timeout(3000), catchError(() => of(null)))
      .subscribe((invitations) => { if (invitations) this.invitations.update((items) => ({ ...items, [businessId]: invitations })); });
  }

  createBusiness(request: Omit<Business, 'id'>): void {
    const fallback: Business = { ...request, id: Math.max(0, ...(this.auth.session()?.memberships.map((item) => item.businessId) ?? [])) + 1 };
    this.http.post<Business>(`${API_URL}/businesses`, request, { withCredentials: true })
      .pipe(catchError(() => this.auth.demoMode() ? of(fallback) : EMPTY))
      .subscribe((business) => {
        const session = this.auth.session();
        if (!session) return;
        const membership: BusinessMembership = { id: Date.now(), businessId: business.id, accountId: session.account.id, role: 'OWNER', active: true, business };
        this.auth.updateSession({ ...session, memberships: [...session.memberships, membership] });
        this.members.update((items) => ({ ...items, [business.id]: [membership] }));
        this.context.selectBusiness(business.id);
      });
  }

  invite(email: string, role: Exclude<MerchantRole, 'OWNER'>): void {
    const businessId = this.context.activeBusinessId();
    const accountId = this.auth.account()?.id;
    if (!businessId || !accountId) return;
    const fallback: MerchantInvitation = { id: Date.now(), businessId, email, role, status: 'PENDING', expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(), invitedBy: accountId };
    this.http.post<MerchantInvitation>(`${API_URL}/businesses/${businessId}/invitations`, { email, role }, { withCredentials: true })
      .pipe(catchError(() => this.auth.demoMode() ? of(fallback) : EMPTY))
      .subscribe((invitation) => this.invitations.update((items) => ({ ...items, [businessId]: [invitation, ...(items[businessId] ?? [])] })));
  }

  updateRole(membershipId: number, role: MerchantRole): void {
    const businessId = this.context.activeBusinessId();
    if (!businessId) return;
    this.http.patch<BusinessMembership>(`${API_URL}/businesses/${businessId}/members/${membershipId}`, { role }, { withCredentials: true })
      .pipe(catchError(() => this.auth.demoMode() ? of(null) : EMPTY))
      .subscribe((updated) => this.members.update((items) => ({ ...items, [businessId]: (items[businessId] ?? []).map((member) => member.id === membershipId ? (updated ?? { ...member, role }) : member) })));
  }
}

interface ApiMembership extends Omit<BusinessMembership, 'business'> { businessName: string; }

function normalizeMembership(membership: BusinessMembership | ApiMembership): BusinessMembership {
  if ('business' in membership) return membership;
  return { ...membership, business: { id: membership.businessId, name: membership.businessName, email: '', phone: '', active: true } };
}

function demoMembers(): Record<number, BusinessMembership[]> {
  const business = { id: 1, name: 'Chez Marie', email: 'contact@chez-marie.fr', phone: '01 42 36 18 90', active: true };
  return { 1: [
    { id: 1, businessId: 1, accountId: 1, role: 'OWNER', active: true, business },
    { id: 4, businessId: 1, accountId: 2, role: 'STAFF', active: true, business },
    { id: 5, businessId: 1, accountId: 3, role: 'MANAGER', active: true, business },
  ] };
}

function demoInvitations(): Record<number, MerchantInvitation[]> {
  return { 1: [{ id: 1, businessId: 1, email: 'emma@exemple.fr', role: 'STAFF', status: 'PENDING', expiresAt: new Date(Date.now() + 4 * 86_400_000).toISOString(), invitedBy: 1 }] };
}
