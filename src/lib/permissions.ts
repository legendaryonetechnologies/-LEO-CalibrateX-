import type { UserRole } from '@/types/domain';

export interface RoleDefinition {
  id: UserRole;
  label: string;
  shortLabel: string;
  userName: string;
  description: string;
  permissions: {
    clients: { read: boolean; write: boolean; archive: boolean };
    instruments: { read: boolean; write: boolean; archive: boolean };
    jobs: { read: boolean; write: boolean; archive: boolean };
    standards: { read: boolean; write: boolean; archive: boolean };
    readings: { read: boolean; write: boolean; archive: boolean };
    reviews: { read: boolean; write: boolean; approve: boolean; archive: boolean };
    billing: { read: boolean; write: boolean; voidRecord: boolean };
    reports: { read: boolean; export: boolean };
    settings: { read: boolean; configure: boolean; reset: boolean };
  };
}

export const ROLE_DEFINITIONS: Record<UserRole, RoleDefinition> = {
  lab_manager: {
    id: 'lab_manager',
    label: 'Calibration Lab Manager',
    shortLabel: 'Lab Manager',
    userName: 'Aravind Sundaram',
    description: 'Full demonstration access across all modules, approvals, reports, and settings.',
    permissions: {
      clients: { read: true, write: true, archive: true },
      instruments: { read: true, write: true, archive: true },
      jobs: { read: true, write: true, archive: true },
      standards: { read: true, write: true, archive: true },
      readings: { read: true, write: true, archive: true },
      reviews: { read: true, write: true, approve: true, archive: true },
      billing: { read: true, write: true, voidRecord: true },
      reports: { read: true, export: true },
      settings: { read: true, configure: true, reset: true },
    },
  },
  instrument_registrar: {
    id: 'instrument_registrar',
    label: 'Instrument Registrar',
    shortLabel: 'Registrar',
    userName: 'Kavitha Ramanathan',
    description: 'Manages client aliases, instrument registry, job intake, and scheduling.',
    permissions: {
      clients: { read: true, write: true, archive: true },
      instruments: { read: true, write: true, archive: true },
      jobs: { read: true, write: true, archive: false },
      standards: { read: true, write: false, archive: false },
      readings: { read: true, write: false, archive: false },
      reviews: { read: true, write: false, approve: false, archive: false },
      billing: { read: true, write: false, voidRecord: false },
      reports: { read: true, export: true },
      settings: { read: true, configure: false, reset: false },
    },
  },
  technician_recorder: {
    id: 'technician_recorder',
    label: 'Technician Recorder',
    shortLabel: 'Technician',
    userName: 'Karthik Balasubramanian',
    description: 'Logs job progress, reference standard links, and worksheet readings.',
    permissions: {
      clients: { read: true, write: false, archive: false },
      instruments: { read: true, write: false, archive: false },
      jobs: { read: true, write: true, archive: false },
      standards: { read: true, write: true, archive: false },
      readings: { read: true, write: true, archive: false },
      reviews: { read: true, write: false, approve: false, archive: false },
      billing: { read: false, write: false, voidRecord: false },
      reports: { read: true, export: false },
      settings: { read: true, configure: false, reset: false },
    },
  },
  technical_reviewer: {
    id: 'technical_reviewer',
    label: 'Technical Reviewer',
    shortLabel: 'Reviewer',
    userName: 'Meenakshi Iyer',
    description: 'Reviews recorded readings, assigns disposition, and finalizes demo records.',
    permissions: {
      clients: { read: true, write: false, archive: false },
      instruments: { read: true, write: false, archive: false },
      jobs: { read: true, write: false, archive: false },
      standards: { read: true, write: true, archive: false },
      readings: { read: true, write: false, archive: false },
      reviews: { read: true, write: true, approve: true, archive: false },
      billing: { read: true, write: false, voidRecord: false },
      reports: { read: true, export: true },
      settings: { read: true, configure: false, reset: false },
    },
  },
  client_accounts: {
    id: 'client_accounts',
    label: 'Client Accounts User',
    shortLabel: 'Accounts',
    userName: 'Pradeep Natarajan',
    description: 'Handles handover release notes, fee entries, invoices, payments, and renewals.',
    permissions: {
      clients: { read: true, write: true, archive: false },
      instruments: { read: true, write: false, archive: false },
      jobs: { read: true, write: false, archive: false },
      standards: { read: true, write: false, archive: false },
      readings: { read: true, write: false, archive: false },
      reviews: { read: true, write: false, approve: false, archive: false },
      billing: { read: true, write: true, voidRecord: true },
      reports: { read: true, export: true },
      settings: { read: true, configure: false, reset: false },
    },
  },
};

export function getRolePermissions(role: UserRole) {
  return ROLE_DEFINITIONS[role]?.permissions ?? ROLE_DEFINITIONS.lab_manager.permissions;
}

export const ROLE_OPTIONS = Object.values(ROLE_DEFINITIONS);
