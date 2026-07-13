import { DatePipe } from '@angular/common';
import { Component, effect, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { BusinessContextService } from '../../core/business-context.service';
import { MerchantAuthService } from '../../core/merchant-auth.service';
import { MerchantRole } from '../../core/models';
import { OrganizationService } from '../../core/organization.service';

@Component({ selector: 'app-team-page', imports: [DatePipe, ReactiveFormsModule], templateUrl: './team.html' })
export class TeamPage {
  protected readonly context = inject(BusinessContextService);
  protected readonly auth = inject(MerchantAuthService);
  protected readonly organization = inject(OrganizationService);
  protected readonly inviteOpen = signal(false);
  protected readonly invited = signal(false);
  protected readonly inviteForm = new FormGroup({
    email: new FormControl('', [Validators.required, Validators.email]),
    role: new FormControl<'MANAGER' | 'STAFF'>('STAFF', [Validators.required]),
  });

  constructor() {
    effect(() => {
      this.context.activeBusinessId();
      this.organization.loadTeam();
    });
  }

  protected invite(): void {
    if (this.inviteForm.invalid) {
      this.inviteForm.markAllAsTouched();
      return;
    }
    const value = this.inviteForm.getRawValue();
    this.organization.invite(value.email!, value.role!);
    this.inviteForm.reset({ role: 'STAFF' });
    this.inviteOpen.set(false);
    this.invited.set(true);
    window.setTimeout(() => this.invited.set(false), 2500);
  }

  protected changeRole(membershipId: number, role: string): void {
    this.organization.updateRole(membershipId, role as MerchantRole);
  }

  protected person(accountId: number): { name: string; email: string } {
    const membership = this.organization.currentMembers().find((member) => member.accountId === accountId);
    if (membership?.firstName && membership.lastName) return { name: `${membership.firstName} ${membership.lastName}`, email: membership.email ?? '' };
    if (accountId === this.auth.account()?.id) return { name: `${this.auth.account()?.firstName} ${this.auth.account()?.lastName}`, email: this.auth.account()?.email ?? '' };
    if (accountId === 2) return { name: 'Lucas Martin', email: 'lucas@shopwise.fr' };
    return { name: 'Sophie Bernard', email: 'sophie@shopwise.fr' };
  }

  protected initials(name: string): string { return name.split(' ').map((part) => part[0]).join('').slice(0, 2); }
  protected roleLabel(role: MerchantRole): string { return role === 'OWNER' ? 'Propriétaire' : role === 'MANAGER' ? 'Responsable' : 'Employé'; }
}
