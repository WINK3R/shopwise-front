import { Routes } from '@angular/router';
import { managerGuard, merchantGuard } from './core/merchant.guard';

export const routes: Routes = [
  { path: 'connexion-commercant', loadComponent: () => import('./pages/merchant-login/merchant-login').then((m) => m.MerchantLoginPage) },
  { path: 'dashboard', canActivate: [merchantGuard], loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.DashboardPage) },
  { path: 'agenda', canActivate: [merchantGuard], loadComponent: () => import('./pages/agenda/agenda').then((m) => m.AgendaPage) },
  { path: 'rendez-vous', canActivate: [merchantGuard], loadComponent: () => import('./pages/appointments/appointments').then((m) => m.AppointmentsPage) },
  { path: 'rendez-vous/nouveau', canActivate: [merchantGuard], loadComponent: () => import('./pages/appointments/appointments').then((m) => m.AppointmentsPage), data: { create: true } },
  { path: 'prestations', canActivate: [merchantGuard], loadComponent: () => import('./pages/services/services').then((m) => m.ServicesPage) },
  { path: 'clients', canActivate: [merchantGuard], loadComponent: () => import('./pages/clients/clients').then((m) => m.ClientsPage) },
  { path: 'fidelite', canActivate: [merchantGuard, managerGuard], loadComponent: () => import('./pages/loyalty/loyalty').then((m) => m.LoyaltyPage) },
  { path: 'equipe', canActivate: [merchantGuard], loadComponent: () => import('./pages/team/team').then((m) => m.TeamPage) },
  { path: 'espace-client', loadComponent: () => import('./pages/customer-space/customer-space').then((m) => m.CustomerSpacePage) },
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: '**', redirectTo: 'dashboard' },
];
