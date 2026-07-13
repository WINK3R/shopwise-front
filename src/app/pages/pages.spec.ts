import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AgendaPage } from './agenda/agenda';
import { AppointmentsPage } from './appointments/appointments';
import { ClientsPage } from './clients/clients';
import { CustomerSpacePage } from './customer-space/customer-space';
import { DashboardPage } from './dashboard/dashboard';
import { LoyaltyPage } from './loyalty/loyalty';
import { MerchantLoginPage } from './merchant-login/merchant-login';
import { ServicesPage } from './services/services';
import { TeamPage } from './team/team';

registerLocaleData(localeFr);

describe('ShopWise pages', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.setItem('shopwise.demo-account', '1');
    TestBed.configureTestingModule({
      imports: [DashboardPage, AgendaPage, AppointmentsPage, ClientsPage, LoyaltyPage, CustomerSpacePage, MerchantLoginPage, ServicesPage, TeamPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.match(() => true);
    http.verify({ ignoreCancelled: true });
    localStorage.clear();
  });

  it('renders dashboard and exercises agenda navigation', () => {
    const dashboardFixture = TestBed.createComponent(DashboardPage);
    dashboardFixture.detectChanges();
    const dashboard = dashboardFixture.componentInstance as any;
    expect(dashboard.greeting()).toMatch(/Bonjour|Bonsoir/);
    expect(dashboard.initials(1)).toBe('CM');

    const agendaFixture = TestBed.createComponent(AgendaPage);
    agendaFixture.detectChanges();
    const agenda = agendaFixture.componentInstance as any;
    const originalWeek = agenda.weekStart().getTime();
    agenda.moveWeek(1);
    expect(agenda.weekStart().getTime()).not.toBe(originalWeek);
    agenda.goToday();
    const appointments = agenda.appointmentsForDay(new Date());
    expect(agenda.dateKey(new Date())).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    if (appointments[0]) {
      expect(agenda.topFor(appointments[0])).toBeGreaterThanOrEqual(0);
      expect(agenda.heightFor(appointments[0])).toBeGreaterThanOrEqual(46);
      expect(agenda.initials(appointments[0].clientId)).toBeTruthy();
    }
  });

  it('validates appointment and client forms and filters their lists', () => {
    const appointmentsFixture = TestBed.createComponent(AppointmentsPage);
    appointmentsFixture.detectChanges();
    const appointments = appointmentsFixture.componentInstance as any;
    appointments.createAppointment();
    expect(appointments.form.invalid).toBe(true);
    appointments.search.set('Camille');
    expect(appointments.filteredAppointments().every((item: any) => item.clientId === 1)).toBe(true);
    appointments.status.set('HONORED');
    appointments.date.set('2026-01-01');
    appointments.resetFilters();
    expect(appointments.search()).toBe('');
    appointments.form.setValue({ clientId: 1, serviceId: 1, date: '2026-07-20', time: '09:00', comment: 'Test' });
    appointments.createAppointment();
    appointments.updateStatus(1, 'CANCELED');
    expect(appointments.initials(1)).toBe('CM');

    const clientsFixture = TestBed.createComponent(ClientsPage);
    clientsFixture.detectChanges();
    const clients = clientsFixture.componentInstance as any;
    clients.openCreate();
    clients.saveClient();
    expect(clients.form.invalid).toBe(true);
    clients.selectedId.set(1);
    TestBed.flushEffects();
    clients.openEdit();
    expect(clients.editing()).toBe(true);
    clients.form.patchValue({ phone: '0611223344' });
    clients.saveClient();
    expect(clients.initials('Alice', 'Martin')).toBe('AM');
  });

  it('covers loyalty, customer login and merchant login interactions', () => {
    const loyaltyFixture = TestBed.createComponent(LoyaltyPage);
    loyaltyFixture.detectChanges();
    const loyalty = loyaltyFixture.componentInstance as any;
    loyalty.selectedId.set(2);
    TestBed.flushEffects();
    expect(loyalty.initials('Alice', 'Martin')).toBe('AM');
    expect(loyalty.totalPoints()).toBeGreaterThan(0);

    const customerFixture = TestBed.createComponent(CustomerSpacePage);
    customerFixture.detectChanges();
    const customer = customerFixture.componentInstance as any;
    customer.login();
    customer.logout();
    expect(customer.clientId()).toBeNull();

    const merchantFixture = TestBed.createComponent(MerchantLoginPage);
    merchantFixture.detectChanges();
    const merchant = merchantFixture.componentInstance as any;
    merchant.form.setValue({ email: 'owner@shopwise.local', password: 'Shopwise123!' });
    merchant.login();
    expect(merchant.submitting()).toBe(true);
  });

  it('validates service creation and team management', () => {
    const servicesFixture = TestBed.createComponent(ServicesPage);
    servicesFixture.detectChanges();
    const services = servicesFixture.componentInstance as any;
    services.form.reset();
    services.createService();
    expect(services.form.invalid).toBe(true);
    services.form.setValue({ name: 'Conseil', description: 'Conseil personnalisé', durationMinutes: 45, loyaltyPoints: 20 });
    services.createService();
    expect(services.submitting()).toBe(true);
    expect(services.canCreate()).toBe(true);

    const teamFixture = TestBed.createComponent(TeamPage);
    teamFixture.detectChanges();
    TestBed.flushEffects();
    const team = teamFixture.componentInstance as any;
    team.inviteForm.reset();
    team.invite();
    expect(team.inviteForm.invalid).toBe(true);
    team.inviteForm.setValue({ email: 'new@example.fr', role: 'STAFF' });
    team.invite();
    team.changeRole(4, 'MANAGER');
    expect(team.person(1).email).toContain('@');
    expect(team.person(2).name).toContain('Lucas');
    expect(team.person(999).name).toContain('Sophie');
    expect(team.initials('Alice Martin')).toBe('AM');
    expect(team.roleLabel('OWNER')).toBe('Propriétaire');
    expect(team.roleLabel('MANAGER')).toBe('Responsable');
    expect(team.roleLabel('STAFF')).toBe('Employé');
  });
});
