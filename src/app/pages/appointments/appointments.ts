import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AppointmentStatus } from '../../core/models';
import { ShopwiseService } from '../../core/shopwise.service';
import { MerchantAuthService } from '../../core/merchant-auth.service';

@Component({
  selector: 'app-appointments-page',
  imports: [DatePipe, ReactiveFormsModule],
  templateUrl: './appointments.html',
})
export class AppointmentsPage {
  protected readonly shop = inject(ShopwiseService);
  private readonly auth = inject(MerchantAuthService);
  private readonly route = inject(ActivatedRoute);
  protected readonly showForm = signal(this.route.snapshot.data['create'] === true);
  protected readonly search = signal('');
  protected readonly status = signal<'ALL' | AppointmentStatus>('ALL');
  protected readonly date = signal('');
  protected readonly saved = signal(false);

  protected readonly filteredAppointments = computed(() => {
    const search = this.search().toLocaleLowerCase('fr');
    return this.shop.appointments().filter((item) => {
      const matchesSearch = this.shop.clientName(item.clientId).toLocaleLowerCase('fr').includes(search);
      const matchesStatus = this.status() === 'ALL' || item.status === this.status();
      const matchesDate = !this.date() || item.startsAt.startsWith(this.date());
      return matchesSearch && matchesStatus && matchesDate;
    });
  });

  protected readonly form = new FormGroup({
    clientId: new FormControl<number | null>(null, [Validators.required]),
    serviceId: new FormControl<number | null>(null, [Validators.required]),
    date: new FormControl(localDateKey(new Date()), [Validators.required]),
    time: new FormControl('09:00', [Validators.required]),
    comment: new FormControl(''),
  });

  protected createAppointment(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.shop.createAppointment({
      businessId: 0,
      clientId: value.clientId!,
      serviceId: value.serviceId!,
      merchantId: this.auth.account()?.id ?? null,
      startsAt: `${value.date}T${value.time}:00`,
      comment: value.comment || null,
    });
    this.saved.set(true);
    this.showForm.set(false);
    this.form.reset({ date: localDateKey(new Date()), time: '09:00', comment: '' });
    window.setTimeout(() => this.saved.set(false), 2800);
  }

  protected updateStatus(id: number, status: AppointmentStatus): void {
    this.shop.updateAppointmentStatus(id, status);
  }

  protected resetFilters(): void {
    this.search.set('');
    this.status.set('ALL');
    this.date.set('');
  }

  protected initials(clientId: number): string {
    return this.shop.clientName(clientId).split(' ').map((part) => part[0]).join('').slice(0, 2);
  }
}

function localDateKey(date: Date): string {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}
