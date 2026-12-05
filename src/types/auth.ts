import { EntityCode } from './erp';

export type UserDepartment =
  | 'EXECUTIVE'
  | 'SALES_MARKETING'
  | 'SOURCING_MERCHANDISING'
  | 'FACTORY_COMPLIANCE'
  | 'FINANCE_COMMERCIAL'
  | 'LOGISTICS_FULFILLMENT'
  | 'IT_SYSTEMS_ADMIN'
  | 'GENERAL';

export type UserRole =
  | 'SUPER_ADMIN'
  | 'DIRECTOR'
  | 'EXECUTIVE_SALES_MARKETING'
  | 'SOURCING_DIRECTOR'
  | 'COMPLIANCE_AUDITOR'
  | 'FINANCE_CONTROLLER'
  | 'LOGISTICS_MANAGER'
  | 'MEMBER'
  | 'VIEWER'
  | 'BUYER_VIEWER';

export type TwoFactorMethod = 'AUTHENTICATOR_APP' | 'NONE';

export interface UserSession {
  id: string;
  device: string;
  browser: string;
  ipAddress: string;
  location: string;
  isCurrent: boolean;
  lastActive: string;
}

export interface SecurityLogItem {
  id: string;
  timestamp: string;
  event: string;
  ip: string;
  location: string;
  status: 'SUCCESS' | 'WARNING' | 'FAILED';
  details?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  designation: string;
  department: UserDepartment;
  role: UserRole;
  approvalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  allowedApps?: string[];
  entityAccess: EntityCode[];
  primaryEntity: EntityCode;
  avatarInitials: string;
  avatarColor: string;
  avatarUrl?: string;
  signatureText?: string;
  twoFactorEnabled: boolean;
  twoFactorMethod: TwoFactorMethod;
  status: 'ACTIVE' | 'PENDING' | 'SUSPENDED' | 'REJECTED';
  lastLogin: string;
  createdDate: string;
  securityLogs: SecurityLogItem[];
  activeSessions: UserSession[];
}

export interface AuthState {
  currentUser: UserProfile | null;
  isAuthenticated: boolean;
  rememberMe: boolean;
}
