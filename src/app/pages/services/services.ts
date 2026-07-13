import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { BusinessContextService } from '../../core/business-context.service';
import { ShopwiseService } from '../../core/shopwise.service';

@Component({
  selector: 'app-services-page',
  imports: [ReactiveFormsModule],
  templateUrl: './services.html',
})
export class ServicesPage {
  protected readonly shop = inject(ShopwiseService);
  protected readonly context = inject(BusinessContextService);
  protected readonly showForm = signal(false);
  protected readonly saved = signal(false);
  protected readonly saveError = signal(false);
  protected readonly submitting = signal(false);
  protected readonly canCreate = computed(() => this.context.activeMembership()?.role !== 'STAFF');
  protected readonly activeServices = computed(() => this.shop.services().filter((service) => service.active).length);
  protected readonly form = new FormGroup({
    name: new FormControl('', [Validators.required]),
    description: new FormControl('', [Validators.required]),
    durationMinutes: new FormControl<number | null>(30, [Validators.required, Validators.min(1)]),
    loyaltyPoints: new FormControl<number | null>(0, [Validators.required, Validators.min(0)]),
  });

  protected createService(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.submitting.set(true);
    this.saveError.set(false);
    this.shop.createService({
      name: value.name!,
      description: value.description!,
      durationMinutes: value.durationMinutes!,
      loyaltyPoints: value.loyaltyPoints!,
      active: true,
    }).subscribe((service) => {
      this.submitting.set(false);
      if (!service) {
        this.saveError.set(true);
        return;
      }
      this.showForm.set(false);
      this.saved.set(true);
      this.form.reset({ durationMinutes: 30, loyaltyPoints: 0 });
      window.setTimeout(() => this.saved.set(false), 2500);
    });
  }
}
