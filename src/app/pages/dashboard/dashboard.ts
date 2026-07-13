import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ShopwiseService } from '../../core/shopwise.service';
import { BusinessContextService } from '../../core/business-context.service';

@Component({
  selector: 'app-dashboard-page',
  imports: [DatePipe, RouterLink],
  templateUrl: './dashboard.html',
})
export class DashboardPage {
  protected readonly shop = inject(ShopwiseService);
  protected readonly context = inject(BusinessContextService);
  protected readonly today = new Date();
  protected readonly todayKey = localDateKey(this.today);
  protected readonly todayAppointments = computed(() =>
    this.shop.appointments().filter((item) => item.startsAt.slice(0, 10) === this.todayKey),
  );
  protected readonly honoredCount = computed(
    () => this.shop.appointments().filter((item) => item.status === 'HONORED').length,
  );
  protected readonly weekCount = computed(() => this.shop.appointments().filter((item) => item.status !== 'CANCELED').length);
  protected readonly pointsGiven = computed(() =>
    Object.values(this.shop.transactions()).flat().filter((item) => item.pointsDelta > 0).reduce((sum, item) => sum + item.pointsDelta, 0),
  );

  protected greeting(): string {
    const hour = new Date().getHours();
    return hour < 18 ? 'Bonjour Marie' : 'Bonsoir Marie';
  }

  protected initials(clientId: number): string {
    return this.shop.clientName(clientId).split(' ').map((part) => part[0]).join('').slice(0, 2);
  }
}

function localDateKey(date: Date): string {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}
