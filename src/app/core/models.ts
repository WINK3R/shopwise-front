export type AppointmentStatus = 'SCHEDULED' | 'HONORED' | 'CANCELED';
export type TransactionType = 'EARNED' | 'REDEEMED' | 'ADJUSTMENT';
export type MerchantRole = 'OWNER' | 'MANAGER' | 'STAFF';
export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';

export interface Business {
  id: number;
  name: string;
  email: string;
  phone: string;
  active: boolean;
}

export interface MerchantAccount {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  active: boolean;
  lastLogin: string | null;
}

export interface BusinessMembership {
  id: number;
  businessId: number;
  accountId: number;
  role: MerchantRole;
  active: boolean;
  business: Business;
  firstName?: string;
  lastName?: string;
  email?: string;
}

export interface MerchantSession {
  account: MerchantAccount;
  memberships: BusinessMembership[];
}

export interface MerchantInvitation {
  id: number;
  businessId: number;
  email: string;
  role: Exclude<MerchantRole, 'OWNER'>;
  status: InvitationStatus;
  expiresAt: string;
  invitedBy?: number;
}

export interface Client {
  id: number;
  businessId: number | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ClientRequest = Omit<Client, 'id' | 'createdAt' | 'updatedAt'>;

export interface ShopService {
  id: number;
  businessId: number;
  name: string;
  description: string;
  durationMinutes: number;
  loyaltyPoints: number;
  active: boolean;
}

export interface Appointment {
  id: number;
  businessId: number;
  clientId: number;
  serviceId: number;
  merchantId: number | null;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppointmentRequest {
  businessId: number;
  clientId: number;
  serviceId: number;
  merchantId: number | null;
  startsAt: string;
  comment: string | null;
}

export interface LoyaltyAccount {
  id: number;
  clientId: number;
  pointsBalance: number;
  updatedAt: string;
}

export interface LoyaltyTransaction {
  id: number;
  appointmentId: number | null;
  type: TransactionType;
  pointsDelta: number;
  reason: string;
  transactionDate: string;
}

export interface CustomerAccount {
  id: number;
  clientId: number;
  active: boolean;
  lastLogin: string | null;
}
