import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Appointment } from '../../core/models';
import { ShopwiseService } from '../../core/shopwise.service';

@Component({
  selector: 'app-agenda-page',
  imports: [DatePipe, RouterLink],
  templateUrl: './agenda.html',
})
export class AgendaPage {
  protected readonly shop = inject(ShopwiseService);
  protected readonly weekStart = signal(startOfWeek(new Date()));
  protected readonly days = computed(() => Array.from({ length: 6 }, (_, index) => addDays(this.weekStart(), index)));
  protected readonly hours = Array.from({ length: 10 }, (_, index) => index + 8);
  protected readonly selectedDay = signal(localDateKey(new Date()));
  protected readonly mobileAppointments = computed(() =>
    this.shop.appointments().filter((item) => item.startsAt.slice(0, 10) === this.selectedDay()),
  );

  protected moveWeek(direction: number): void {
    this.weekStart.update((date) => addDays(date, direction * 7));
  }

  protected goToday(): void {
    const today = new Date();
    this.weekStart.set(startOfWeek(today));
    this.selectedDay.set(localDateKey(today));
  }

  protected appointmentsForDay(date: Date): Appointment[] {
    const key = localDateKey(date);
    return this.shop.appointments().filter((item) => item.startsAt.slice(0, 10) === key);
  }

  protected dateKey(date: Date): string {
    return localDateKey(date);
  }

  protected topFor(appointment: Appointment): number {
    const date = new Date(appointment.startsAt);
    return (date.getHours() - 8) * 72 + date.getMinutes() * 1.2;
  }

  protected heightFor(appointment: Appointment): number {
    const duration = (new Date(appointment.endsAt).getTime() - new Date(appointment.startsAt).getTime()) / 60_000;
    return Math.max(46, duration * 1.2 - 6);
  }

  protected initials(clientId: number): string {
    return this.shop.clientName(clientId).split(' ').map((part) => part[0]).join('').slice(0, 2);
  }
}

function startOfWeek(date: Date): Date {
  const result = new Date(date);
  const day = result.getDay() || 7;
  result.setDate(result.getDate() - day + 1);
  result.setHours(0, 0, 0, 0);
  return result;
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function localDateKey(date: Date): string {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}
