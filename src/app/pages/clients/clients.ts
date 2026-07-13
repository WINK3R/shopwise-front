import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ShopwiseService } from '../../core/shopwise.service';

@Component({
  selector: 'app-clients-page',
  imports: [DatePipe, ReactiveFormsModule],
  templateUrl: './clients.html',
})
export class ClientsPage {
  protected readonly shop = inject(ShopwiseService);
  protected readonly search = signal('');
  protected readonly selectedId = signal<number | null>(null);
  protected readonly showForm = signal(false);
  protected readonly editing = signal(false);
  protected readonly saved = signal(false);

  protected readonly filteredClients = computed(() => {
    const value = this.search().toLocaleLowerCase('fr');
    return this.shop.clients().filter((client) =>
      `${client.firstName} ${client.lastName} ${client.email} ${client.phone}`.toLocaleLowerCase('fr').includes(value),
    );
  });
  protected readonly selectedClient = computed(() =>
    this.shop.clients().find((client) => client.id === this.selectedId()) ?? null,
  );
  protected readonly clientAppointments = computed(() =>
    this.shop.appointments().filter((item) => item.clientId === this.selectedId()).sort((a, b) => b.startsAt.localeCompare(a.startsAt)),
  );

  protected readonly form = new FormGroup({
    firstName: new FormControl('', [Validators.required]),
    lastName: new FormControl('', [Validators.required]),
    email: new FormControl('', [Validators.required, Validators.email]),
    phone: new FormControl('', [Validators.required]),
  });

  constructor() {
    effect(() => {
      const id = this.selectedId();
      if (id) this.shop.loadLoyalty(id);
    });
  }

  protected openCreate(): void {
    this.editing.set(false);
    this.form.reset();
    this.showForm.set(true);
  }

  protected openEdit(): void {
    const client = this.selectedClient();
    if (!client) return;
    this.editing.set(true);
    this.form.setValue({ firstName: client.firstName, lastName: client.lastName, email: client.email, phone: client.phone });
    this.showForm.set(true);
  }

  protected saveClient(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const request = { businessId: null, firstName: value.firstName!, lastName: value.lastName!, email: value.email!, phone: value.phone!, active: true };
    const current = this.selectedClient();
    if (this.editing() && current) this.shop.updateClient(current.id, request);
    else this.shop.createClient(request);
    this.showForm.set(false);
    this.saved.set(true);
    window.setTimeout(() => this.saved.set(false), 2500);
  }

  protected initials(firstName: string, lastName: string): string {
    return `${firstName[0] ?? ''}${lastName[0] ?? ''}`;
  }
}
