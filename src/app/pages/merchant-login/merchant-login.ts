import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MerchantAuthService } from '../../core/merchant-auth.service';

@Component({
  selector: 'app-merchant-login-page',
  imports: [ReactiveFormsModule],
  templateUrl: './merchant-login.html',
})
export class MerchantLoginPage {
  private readonly auth = inject(MerchantAuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly error = signal(false);
  protected readonly submitting = signal(false);
  protected readonly form = new FormGroup({
    email: new FormControl('owner@shopwise.local', [Validators.required, Validators.email]),
    password: new FormControl('Shopwise123!', [Validators.required]),
  });

  constructor() {
    if (this.auth.authenticated()) void this.router.navigateByUrl('/dashboard');
  }

  protected login(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    const value = this.form.getRawValue();
    this.auth.login(value.email!, value.password!).subscribe((session) => {
      this.submitting.set(false);
      this.error.set(!session);
      if (session) void this.router.navigateByUrl(this.route.snapshot.queryParamMap.get('returnUrl') ?? '/dashboard');
    });
  }
}
