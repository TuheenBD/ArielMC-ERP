import { UserProfile } from '@/types/auth';

// All hardcoded credentials, mock accounts, TOTP secrets, and recovery codes have been purged.
// Users are authenticated exclusively server-side via Supabase Auth & enterprise_profiles.
export const INITIAL_USERS: UserProfile[] = [];

export const UNASSIGNED_LOCKED_USER: UserProfile = {
  id: 'unauthenticated',
  name: 'Locked Session',
  email: '',
  phone: '',
  designation: 'Authentication Required',
  department: 'GENERAL',
  role: 'VIEWER',
  approvalStatus: 'PENDING',
  entityAccess: [],
  primaryEntity: 'ARIEL_BD',
  avatarInitials: '--',
  avatarColor: '#1F3A2E',
  twoFactorEnabled: false,
  twoFactorMethod: 'NONE',
  status: 'PENDING',
  lastLogin: '',
  createdDate: '',
  activeSessions: [],
  securityLogs: [],
};
