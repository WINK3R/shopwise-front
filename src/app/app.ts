import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { BusinessContextService } from './core/business-context.service';
import { MerchantAuthService } from './core/merchant-auth.service';
import { OrganizationService } from './core/organization.service';
import { MerchantRole } from './core/models';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ReactiveFormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly auth = inject(MerchantAuthService);
  protected readonly context = inject(BusinessContextService);
  private readonly organization = inject(OrganizationService);
  private readonly router = inject(Router);
  protected readonly menuOpen = signal(false);
  protected readonly businessMenuOpen = signal(false);
  protected readonly createBusinessOpen = signal(false);
  protected readonly businessCreated = signal(false);
  protected readonly businessForm = new FormGroup({
    name: new FormControl('', [Validators.required]),
    email: new FormControl('', [Validators.required, Validators.email]),
    phone: new FormControl('', [Validators.required]),
  });

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected selectBusiness(businessId: number): void {
    const membership = this.context.memberships().find((item) => item.businessId === businessId);
    this.context.selectBusiness(businessId);
    this.businessMenuOpen.set(false);
    this.closeMenu();
    if (membership?.role === 'STAFF' && this.router.url.startsWith('/fidelite')) void this.router.navigateByUrl('/dashboard');
  }

  protected roleLabel(role: MerchantRole | undefined): string {
    return role === 'OWNER' ? 'Propriétaire' : role === 'MANAGER' ? 'Responsable' : 'Employé';
  }

  protected initials(name: string | undefined): string {
    return (name ?? 'Commerce').split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  }

  protected canCreateBusiness(): boolean {
    return this.context.memberships().some((membership) => membership.role === 'OWNER');
  }

  protected createBusiness(): void {
    if (this.businessForm.invalid) {
      this.businessForm.markAllAsTouched();
      return;
    }
    const value = this.businessForm.getRawValue();
    this.organization.createBusiness({ name: value.name!, email: value.email!, phone: value.phone!, active: true });
    this.createBusinessOpen.set(false);
    this.businessCreated.set(true);
    this.businessForm.reset();
    window.setTimeout(() => this.businessCreated.set(false), 2500);
  }

  protected logout(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/connexion-commercant');
  }
}
