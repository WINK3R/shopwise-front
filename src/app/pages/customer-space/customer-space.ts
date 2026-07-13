import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ShopwiseService } from '../../core/shopwise.service';

@Component({ selector: 'app-customer-space-page', imports: [DatePipe, ReactiveFormsModule], templateUrl: './customer-space.html' })
export class CustomerSpacePage {
  protected readonly Math = Math;
  protected readonly shop = inject(ShopwiseService);
  protected readonly clientId = signal<number | null>(null);
  protected readonly error = signal(false);
  protected readonly loginForm = new FormGroup({
    email: new FormControl('camille.moreau@exemple.fr', [Validators.required, Validators.email]),
    password: new FormControl('demo', [Validators.required]),
  });
  protected readonly client = computed(() => this.shop.clients().find((item) => item.id === this.clientId()));
  protected readonly transactions = computed(() => this.clientId() ? (this.shop.transactions()[this.clientId()!] ?? []) : []);
  protected readonly appointments = computed(() => this.shop.appointments().filter((item) => item.clientId === this.clientId()).sort((a, b) => b.startsAt.localeCompare(a.startsAt)));

  protected login(): void {
    if (this.loginForm.invalid) return;
    const value = this.loginForm.getRawValue();
    this.shop.login(value.email!, value.password!).subscribe((account) => {
      if (!account) { this.error.set(true); return; }
      this.clientId.set(account.clientId);
      this.shop.loadLoyalty(account.clientId);
      this.error.set(false);
    });
  }

  protected logout(): void { this.clientId.set(null); }
}
