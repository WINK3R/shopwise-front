import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { toObservable } from '@angular/core/rxjs-interop';
import { filter, map, take } from 'rxjs';
import { MerchantAuthService } from './merchant-auth.service';
import { BusinessContextService } from './business-context.service';

export const merchantGuard: CanActivateFn = (_, state) => {
  const auth = inject(MerchantAuthService);
  const router = inject(Router);
  return toObservable(auth.loading).pipe(
    filter((loading) => !loading),
    take(1),
    map(() => auth.authenticated() || router.createUrlTree(['/connexion-commercant'], { queryParams: { returnUrl: state.url } })),
  );
};

export const managerGuard: CanActivateFn = () => {
  const auth = inject(MerchantAuthService);
  const context = inject(BusinessContextService);
  const router = inject(Router);
  return toObservable(auth.loading).pipe(
    filter((loading) => !loading),
    take(1),
    map(() => context.activeMembership()?.role !== 'STAFF' || router.createUrlTree(['/dashboard'])),
  );
};
