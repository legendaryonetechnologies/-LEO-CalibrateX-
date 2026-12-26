export type UserRole =
  | 'lab_manager'
  | 'instrument_registrar'
  | 'technician_recorder'
  | 'technical_reviewer'
  | 'client_accounts';

export type InstrumentStatus =
  | 'active'
  | 'due_soon'
  | 'overdue'
  | 'in_job'
  | 'held'
  | 'archived';

export type JobStatus =
  | 'scheduled'
  | 'received'
  | 'in_progress'
  | 'pending_review'
  | 'approved'
  | 'released'
  | 'rejected'
  | 'cancelled'
  | 'archived';

export type StandardStatus =
  | 'active'
  | 'expiring_soon'
  | 'expired'
  | 'quarantined'
  | 'archived';

export type ReadingComparison =
  | 'within_tolerance'
  | 'outside_tolerance'
  | 'manual_only';

export type ReviewDisposition =
  | 'pending'
  | 'accepted_record'
  | 'held_for_revision'
  | 'rework_requested'
  | 'rejected_record';

export type ReviewStatus =
  | 'draft'
  | 'in_review'
  | 'finalized_demo'
  | 'amended'
  | 'archived';

export type BillingStatus =
  | 'draft'
  | 'invoiced'
  | 'partially_paid'
  | 'paid'
  | 'voided'
  | 'reversed'
  | 'archived';

export interface BaseEntity {
  id: string;
  refCode: string;
  createdAt: string;
  updatedAt: string;
  archived?: boolean;
}

export interface ClientAlias extends BaseEntity {
  aliasName: string;
  sectorLabel: string;
  siteLocation: string;
  contactLabel: string;
  phoneDemo: string;
  emailDemo: string;
  notes: string;
}

export interface Instrument extends BaseEntity {
  clientId: string;
  instrumentIdLabel: string;
  serialModelLabel: string;
  measurementCategory: string;
  rangeLabel: string;
  location: string;
  lastDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD manually entered
  intervalMonths: number;
  status: InstrumentStatus;
  notes: string;
}

export interface CalibrationJob extends BaseEntity {
  instrumentId: string;
  clientId: string;
  requestedDate: string; // YYYY-MM-DD
  receivedDate: string; // YYYY-MM-DD or ''
  workOrderLabel: string;
  serviceScopeLabel: string;
  coordinator: string;
  targetCompletion: string; // YYYY-MM-DD
  standardIds: string[];
  status: JobStatus;
  priority: 'normal' | 'urgent' | 'scheduled';
  notes: string;
  chainOfRecord: Array<{
    id: string;
    timestamp: string;
    actor: string;
    event: string;
    note: string;
  }>;
}

export interface ReferenceStandard extends BaseEntity {
  standardIdLabel: string;
  category: string;
  referenceDocLabel: string;
  validUntilDate: string; // YYYY-MM-DD
  recordedStatus: StandardStatus;
  location: string;
  reviewer: string;
  notes: string;
}

export interface ReadingEntry extends BaseEntity {
  jobId: string;
  parameter: string;
  nominalValue: number;
  enteredObservation: string; // numeric string or descriptive observation
  numericObservation: number | null;
  unit: string;
  toleranceValue: number | null; // +/- symmetric tolerance entered by user
  toleranceLabel: string;
  difference: number | null; // observed - nominal
  comparison: ReadingComparison;
  recorder: string;
  recordedAt: string;
  standardId: string;
  notes: string;
}

export interface CertificateRevision {
  version: string;
  savedAt: string;
  actor: string;
  disposition: ReviewDisposition;
  reason: string;
  readingsSnapshotCount: number;
}

export interface ReviewRecord extends BaseEntity {
  jobId: string;
  reviewer: string;
  enteredDisposition: ReviewDisposition;
  reviewDate: string; // YYYY-MM-DD
  certificateDraftId: string;
  version: string;
  amendmentReason: string;
  status: ReviewStatus;
  notes: string;
  revisions: CertificateRevision[];
}

export interface PaymentEntry {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number;
  methodLabel: string; // Simulated local record label
  referenceLabel: string;
  recordedBy: string;
  notes: string;
}

export interface ReleaseBillingRecord extends BaseEntity {
  jobId: string;
  instrumentId: string;
  clientId: string;
  handoverNote: string;
  releaseDate: string; // YYYY-MM-DD or ''
  serviceFee: number;
  invoiceNumber: string;
  paid: number;
  balance: number;
  renewalDate: string; // YYYY-MM-DD or ''
  status: BillingStatus;
  payments: PaymentEntry[];
  currency: string;
  taxLabel: string;
  notes: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: UserRole;
  module:
    | 'clients'
    | 'instruments'
    | 'jobs'
    | 'standards'
    | 'readings'
    | 'reviews'
    | 'billing'
    | 'settings'
    | 'system';
  action: string;
  entityId?: string;
  entityRef?: string;
  summary: string;
}

export interface NotificationItem {
  id: string;
  timestamp: string;
  title: string;
  message: string;
  level: 'info' | 'warning' | 'danger' | 'success';
  link?: string;
  read: boolean;
}

export interface DictionaryConfig {
  serialModelLabels: string[];
  measurementCategories: string[];
  rangeLabels: string[];
  serviceScopeLabels: string[];
  standardCategories: string[];
  units: string[];
  locations: string[];
  coordinators: string[];
  reviewers: string[];
  recorders: string[];
  paymentMethods: string[];
}

export interface NumberingConfig {
  clientPrefix: string;
  instrumentPrefix: string;
  jobPrefix: string;
  standardPrefix: string;
  readingPrefix: string;
  reviewPrefix: string;
  invoicePrefix: string;
}

export interface BusinessSettings {
  companyName: string;
  labName: string;
  addressLine: string;
  cityState: string;
  phoneDemo: string;
  emailDemo: string;
  website: string;
  currency: string;
  dateFormat: 'dd MMM yyyy' | 'yyyy-MM-dd' | 'dd/MM/yyyy';
  defaultIntervalMonths: number;
  dueSoonDays: number;
  defaultServiceFee: number;
  workingHours: string;
  printFooterNote: string;
  requireReviewBeforeRelease: boolean;
  autoUpdateInstrumentDueOnRelease: boolean;
  notifyOverdueInstruments: boolean;
  notifyExpiringStandards: boolean;
  numbering: NumberingConfig;
  dictionaries: DictionaryConfig;
}

export interface AppPreferences {
  theme: 'light' | 'dark';
  sidebarCollapsed: boolean;
  activeRole: UserRole;
  activeUserName: string;
}

export interface AppDatabase {
  schemaVersion: number;
  lastUpdated: string;
  clients: ClientAlias[];
  instruments: Instrument[];
  jobs: CalibrationJob[];
  standards: ReferenceStandard[];
  readings: ReadingEntry[];
  reviews: ReviewRecord[];
  billings: ReleaseBillingRecord[];
  activityLog: ActivityLogEntry[];
  notifications: NotificationItem[];
  settings: BusinessSettings;
  preferences: AppPreferences;
}
