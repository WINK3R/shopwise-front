import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { ShopwiseService } from '../../core/shopwise.service';

@Component({ selector: 'app-loyalty-page', imports: [DatePipe], templateUrl: './loyalty.html' })
export class LoyaltyPage {
  protected readonly shop = inject(ShopwiseService);
  protected readonly selectedId = signal(1);
  protected readonly selectedClient = computed(() => this.shop.clients().find((item) => item.id === this.selectedId()));
  protected readonly balance = computed(() => this.shop.loyalty()[this.selectedId()]?.pointsBalance ?? 0);
  protected readonly transactions = computed(() => this.shop.transactions()[this.selectedId()] ?? []);
  protected readonly totalPoints = computed(() => Object.values(this.shop.loyalty()).reduce((sum, item) => sum + item.pointsBalance, 0));

  constructor() { effect(() => this.shop.loadLoyalty(this.selectedId())); }

  protected initials(firstName: string, lastName: string): string { return `${firstName[0]}${lastName[0]}`; }
}
