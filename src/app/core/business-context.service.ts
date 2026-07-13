import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { MerchantAuthService } from './merchant-auth.service';

const ACTIVE_BUSINESS_KEY = 'shopwise.active-business';

@Injectable({ providedIn: 'root' })
export class BusinessContextService {
  private readonly auth = inject(MerchantAuthService);
  readonly activeBusinessId = signal<number | null>(null);
  readonly memberships = computed(() => this.auth.session()?.memberships.filter((item) => item.active) ?? []);
  readonly activeMembership = computed(() => this.memberships().find((item) => item.businessId === this.activeBusinessId()) ?? null);
  readonly activeBusiness = computed(() => this.activeMembership()?.business ?? null);
  readonly canManageTeam = computed(() => this.activeMembership()?.role === 'OWNER');

  constructor() {
    effect(() => {
      const memberships = this.memberships();
      if (!memberships.length) {
        this.activeBusinessId.set(null);
        return;
      }
      const storedId = Number(localStorage.getItem(ACTIVE_BUSINESS_KEY));
      const currentId = this.activeBusinessId();
      const nextId = memberships.some((item) => item.businessId === currentId)
        ? currentId
        : memberships.some((item) => item.businessId === storedId) ? storedId : memberships[0].businessId;
      if (nextId !== currentId) this.activeBusinessId.set(nextId);
    });
  }

  selectBusiness(businessId: number): void {
    if (!this.memberships().some((item) => item.businessId === businessId)) return;
    localStorage.setItem(ACTIVE_BUSINESS_KEY, String(businessId));
    this.activeBusinessId.set(businessId);
  }
}
