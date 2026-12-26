import { create } from 'zustand';
import type {
  ActivityLogEntry,
  AppDatabase,
  BusinessSettings,
  CalibrationJob,
  ClientAlias,
  Instrument,
  JobStatus,
  PaymentEntry,
  ReadingEntry,
  ReferenceStandard,
  ReleaseBillingRecord,
  ReviewDisposition,
  ReviewRecord,
  UserRole,
} from '@/types/domain';
import { loadDatabase, saveDatabase } from '@/lib/storage';
import { createSeedDatabase } from '@/data/seedData';
import { ROLE_DEFINITIONS } from '@/lib/permissions';
import {
  addMonthsToDate,
  computeReadingArithmetic,
  daysUntil,
  generateId,
  nextRefCode,
  nowISO,
  round2,
  todayISO,
} from '@/lib/utils';

interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface AppState {
  db: AppDatabase;

  // Preferences & UI
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setActiveRole: (role: UserRole) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Clients
  addClient: (input: Omit<ClientAlias, 'id' | 'refCode' | 'createdAt' | 'updatedAt'> & { refCode?: string }) => ActionResult<ClientAlias>;
  updateClient: (id: string, patch: Partial<ClientAlias>) => ActionResult;
  toggleArchiveClient: (id: string) => ActionResult;

  // Instruments
  addInstrument: (input: Omit<Instrument, 'id' | 'refCode' | 'createdAt' | 'updatedAt'> & { refCode?: string }) => ActionResult<Instrument>;
  updateInstrument: (id: string, patch: Partial<Instrument>) => ActionResult;
  duplicateInstrument: (id: string) => ActionResult<Instrument>;
  toggleArchiveInstrument: (id: string) => ActionResult;

  // Jobs
  addJob: (input: Omit<CalibrationJob, 'id' | 'refCode' | 'createdAt' | 'updatedAt' | 'chainOfRecord'> & { refCode?: string }) => ActionResult<CalibrationJob>;
  updateJob: (id: string, patch: Partial<CalibrationJob>, eventNote?: string) => ActionResult;
  transitionJobStatus: (id: string, status: JobStatus, note?: string) => ActionResult;
  toggleArchiveJob: (id: string) => ActionResult;

  // Reference Standards
  addStandard: (input: Omit<ReferenceStandard, 'id' | 'refCode' | 'createdAt' | 'updatedAt'> & { refCode?: string }) => ActionResult<ReferenceStandard>;
  updateStandard: (id: string, patch: Partial<ReferenceStandard>) => ActionResult;
  toggleArchiveStandard: (id: string) => ActionResult;

  // Readings
  addReading: (input: {
    jobId: string;
    parameter: string;
    nominalValue: number;
    enteredObservation: string;
    unit: string;
    toleranceValue: number | null;
    recorder: string;
    standardId: string;
    notes: string;
  }) => ActionResult<ReadingEntry>;
  updateReading: (
    id: string,
    patch: Partial<Pick<ReadingEntry, 'parameter' | 'nominalValue' | 'enteredObservation' | 'unit' | 'toleranceValue' | 'recorder' | 'standardId' | 'notes'>>
  ) => ActionResult;
  deleteReading: (id: string) => ActionResult;

  // Reviews & Certificate Records
  upsertReview: (input: {
    id?: string;
    jobId: string;
    reviewer: string;
    enteredDisposition: ReviewDisposition;
    reviewDate: string;
    certificateDraftId?: string;
    amendmentReason?: string;
    notes: string;
    finalize?: boolean;
  }) => ActionResult<ReviewRecord>;
  toggleArchiveReview: (id: string) => ActionResult;

  // Release & Billing
  upsertBilling: (input: {
    id?: string;
    jobId: string;
    handoverNote: string;
    releaseDate: string;
    serviceFee: number;
    invoiceNumber?: string;
    renewalDate: string;
    notes: string;
    markReleased?: boolean;
  }) => ActionResult<ReleaseBillingRecord>;
  addPayment: (billingId: string, entry: Omit<PaymentEntry, 'id'>) => ActionResult;
  voidOrReverseBilling: (billingId: string, mode: 'voided' | 'reversed', reason: string) => ActionResult;

  // Settings & Data Management
  updateSettings: (patch: Partial<BusinessSettings>) => ActionResult;
  restoreDatabase: (newDb: AppDatabase) => ActionResult;
  resetDemoData: () => void;
}

function logEntry(
  db: AppDatabase,
  module: ActivityLogEntry['module'],
  action: string,
  summary: string,
  entityId?: string,
  entityRef?: string
): ActivityLogEntry {
  return {
    id: generateId('act'),
    timestamp: nowISO(),
    actor: db.preferences.activeUserName,
    role: db.preferences.activeRole,
    module,
    action,
    entityId,
    entityRef,
    summary,
  };
}

function persist(db: AppDatabase): AppDatabase {
  const updated: AppDatabase = {
    ...db,
    lastUpdated: nowISO(),
  };
  saveDatabase(updated);
  return updated;
}

export const useAppStore = create<AppState>((set, get) => ({
  db: loadDatabase(),

  setTheme: (theme) =>
    set((state) => ({
      db: persist({
        ...state.db,
        preferences: { ...state.db.preferences, theme },
      }),
    })),

  toggleTheme: () => {
    const current = get().db.preferences.theme;
    get().setTheme(current === 'light' ? 'dark' : 'light');
  },

  setSidebarCollapsed: (sidebarCollapsed) =>
    set((state) => ({
      db: persist({
        ...state.db,
        preferences: { ...state.db.preferences, sidebarCollapsed },
      }),
    })),

  setActiveRole: (role) =>
    set((state) => {
      const def = ROLE_DEFINITIONS[role];
      return {
        db: persist({
          ...state.db,
          preferences: {
            ...state.db.preferences,
            activeRole: role,
            activeUserName: def.userName,
          },
          activityLog: [
            {
              id: generateId('act'),
              timestamp: nowISO(),
              actor: def.userName,
              role,
              module: 'system' as const,
              action: 'switch_role',
              summary: `Switched demo session role to ${def.label}.`,
            },
            ...state.db.activityLog,
          ].slice(0, 200),
        }),
      };
    }),

  markNotificationRead: (id) =>
    set((state) => ({
      db: persist({
        ...state.db,
        notifications: state.db.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }),
    })),

  markAllNotificationsRead: () =>
    set((state) => ({
      db: persist({
        ...state.db,
        notifications: state.db.notifications.map((n) => ({ ...n, read: true })),
      }),
    })),

  // ── CLIENTS ───────────────────────────────────────────────────────────────
  addClient: (input) => {
    const db = get().db;
    const alias = input.aliasName.trim();
    if (!alias) return { ok: false, error: 'Client alias name is required.' };
    if (db.clients.some((c) => c.aliasName.toLowerCase() === alias.toLowerCase() && !c.archived)) {
      return { ok: false, error: `Client alias "${alias}" already exists.` };
    }
    const refCode = input.refCode?.trim() || nextRefCode(db.settings.numbering.clientPrefix, db.clients.map((c) => c.refCode));
    if (db.clients.some((c) => c.refCode.toLowerCase() === refCode.toLowerCase())) {
      return { ok: false, error: `Reference code "${refCode}" already exists.` };
    }
    const ts = nowISO();
    const record: ClientAlias = {
      ...input,
      id: generateId('cli'),
      refCode,
      aliasName: alias,
      createdAt: ts,
      updatedAt: ts,
    };
    set((state) => ({
      db: persist({
        ...state.db,
        clients: [record, ...state.db.clients],
        activityLog: [
          logEntry(state.db, 'clients', 'create_client', `Registered client alias ${record.aliasName} (${record.refCode}).`, record.id, record.refCode),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true, data: record };
  },

  updateClient: (id, patch) => {
    const db = get().db;
    const target = db.clients.find((c) => c.id === id);
    if (!target) return { ok: false, error: 'Client record not found.' };
    set((state) => ({
      db: persist({
        ...state.db,
        clients: state.db.clients.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: nowISO() } : c)),
        activityLog: [
          logEntry(state.db, 'clients', 'update_client', `Updated client alias ${target.aliasName} (${target.refCode}).`, id, target.refCode),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true };
  },

  toggleArchiveClient: (id) => {
    const db = get().db;
    const target = db.clients.find((c) => c.id === id);
    if (!target) return { ok: false, error: 'Client not found.' };
    const nextArchived = !target.archived;
    set((state) => ({
      db: persist({
        ...state.db,
        clients: state.db.clients.map((c) => (c.id === id ? { ...c, archived: nextArchived, updatedAt: nowISO() } : c)),
        activityLog: [
          logEntry(state.db, 'clients', nextArchived ? 'archive_client' : 'restore_client', `${nextArchived ? 'Archived' : 'Restored'} client ${target.aliasName}.`, id, target.refCode),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true };
  },

  // ── INSTRUMENTS ───────────────────────────────────────────────────────────
  addInstrument: (input) => {
    const db = get().db;
    if (!db.clients.some((c) => c.id === input.clientId)) {
      return { ok: false, error: 'Selected client alias does not exist.' };
    }
    const label = input.instrumentIdLabel.trim();
    if (!label) return { ok: false, error: 'Instrument ID label is required.' };
    if (db.instruments.some((i) => i.instrumentIdLabel.toLowerCase() === label.toLowerCase() && !i.archived)) {
      return { ok: false, error: `Instrument ID "${label}" is already registered.` };
    }
    if (input.lastDate && input.dueDate && input.dueDate < input.lastDate) {
      return { ok: false, error: 'Manually entered due date cannot be earlier than the last date.' };
    }
    const refCode = input.refCode?.trim() || nextRefCode(db.settings.numbering.instrumentPrefix, db.instruments.map((i) => i.refCode));
    if (db.instruments.some((i) => i.refCode.toLowerCase() === refCode.toLowerCase())) {
      return { ok: false, error: `Reference code "${refCode}" already exists.` };
    }
    const ts = nowISO();
    const record: Instrument = {
      ...input,
      id: generateId('ins'),
      refCode,
      instrumentIdLabel: label,
      createdAt: ts,
      updatedAt: ts,
    };
    set((state) => ({
      db: persist({
        ...state.db,
        instruments: [record, ...state.db.instruments],
        activityLog: [
          logEntry(state.db, 'instruments', 'create_instrument', `Registered instrument ${record.instrumentIdLabel} (${record.refCode}).`, record.id, record.refCode),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true, data: record };
  },

  updateInstrument: (id, patch) => {
    const db = get().db;
    const target = db.instruments.find((i) => i.id === id);
    if (!target) return { ok: false, error: 'Instrument not found.' };
    const nextLast = patch.lastDate ?? target.lastDate;
    const nextDue = patch.dueDate ?? target.dueDate;
    if (nextLast && nextDue && nextDue < nextLast) {
      return { ok: false, error: 'Due date cannot be earlier than last date.' };
    }
    set((state) => ({
      db: persist({
        ...state.db,
        instruments: state.db.instruments.map((i) => (i.id === id ? { ...i, ...patch, updatedAt: nowISO() } : i)),
        activityLog: [
          logEntry(state.db, 'instruments', 'update_instrument', `Updated instrument ${target.instrumentIdLabel} (${target.refCode}).`, id, target.refCode),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true };
  },

  duplicateInstrument: (id) => {
    const db = get().db;
    const source = db.instruments.find((i) => i.id === id);
    if (!source) return { ok: false, error: 'Instrument not found.' };
    return get().addInstrument({
      clientId: source.clientId,
      instrumentIdLabel: `${source.instrumentIdLabel}-COPY`,
      serialModelLabel: source.serialModelLabel,
      measurementCategory: source.measurementCategory,
      rangeLabel: source.rangeLabel,
      location: source.location,
      lastDate: source.lastDate,
      dueDate: source.dueDate,
      intervalMonths: source.intervalMonths,
      status: 'active',
      notes: source.notes ? `Duplicated from ${source.refCode}. ${source.notes}` : `Duplicated from ${source.refCode}.`,
    });
  },

  toggleArchiveInstrument: (id) => {
    const db = get().db;
    const target = db.instruments.find((i) => i.id === id);
    if (!target) return { ok: false, error: 'Instrument not found.' };
    const nextArchived = !target.archived;
    set((state) => ({
      db: persist({
        ...state.db,
        instruments: state.db.instruments.map((i) =>
          i.id === id
            ? { ...i, archived: nextArchived, status: nextArchived ? 'archived' : 'active', updatedAt: nowISO() }
            : i
        ),
        activityLog: [
          logEntry(state.db, 'instruments', nextArchived ? 'archive_instrument' : 'restore_instrument', `${nextArchived ? 'Archived' : 'Restored'} instrument ${target.instrumentIdLabel}.`, id, target.refCode),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true };
  },

  // ── JOBS ──────────────────────────────────────────────────────────────────
  addJob: (input) => {
    const db = get().db;
    const instrument = db.instruments.find((i) => i.id === input.instrumentId);
    if (!instrument) return { ok: false, error: 'Linked instrument not found.' };
    if (input.receivedDate && input.requestedDate && input.receivedDate < input.requestedDate) {
      return { ok: false, error: 'Received date cannot precede requested date.' };
    }
    const refCode = input.refCode?.trim() || nextRefCode(db.settings.numbering.jobPrefix, db.jobs.map((j) => j.refCode));
    if (db.jobs.some((j) => j.refCode.toLowerCase() === refCode.toLowerCase())) {
      return { ok: false, error: `Job reference "${refCode}" already exists.` };
    }
    const ts = nowISO();
    const record: CalibrationJob = {
      ...input,
      id: generateId('job'),
      refCode,
      clientId: instrument.clientId,
      createdAt: ts,
      updatedAt: ts,
      chainOfRecord: [
        {
          id: generateId('cor'),
          timestamp: ts,
          actor: db.preferences.activeUserName,
          event: 'Job created',
          note: `Linked to ${instrument.instrumentIdLabel} (${input.serviceScopeLabel}).`,
        },
      ],
    };
    const nextInstStatus =
      input.status === 'received' || input.status === 'in_progress' || input.status === 'pending_review'
        ? 'in_job'
        : instrument.status;

    set((state) => ({
      db: persist({
        ...state.db,
        jobs: [record, ...state.db.jobs],
        instruments: state.db.instruments.map((i) =>
          i.id === instrument.id ? { ...i, status: nextInstStatus, updatedAt: ts } : i
        ),
        activityLog: [
          logEntry(state.db, 'jobs', 'create_job', `Created job ${record.refCode} for instrument ${instrument.instrumentIdLabel}.`, record.id, record.refCode),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true, data: record };
  },

  updateJob: (id, patch, eventNote) => {
    const db = get().db;
    const target = db.jobs.find((j) => j.id === id);
    if (!target) return { ok: false, error: 'Job not found.' };
    const ts = nowISO();
    const chain = eventNote
      ? [
          ...target.chainOfRecord,
          { id: generateId('cor'), timestamp: ts, actor: db.preferences.activeUserName, event: 'Job updated', note: eventNote },
        ]
      : target.chainOfRecord;
    set((state) => ({
      db: persist({
        ...state.db,
        jobs: state.db.jobs.map((j) => (j.id === id ? { ...j, ...patch, chainOfRecord: chain, updatedAt: ts } : j)),
        activityLog: [
          logEntry(state.db, 'jobs', 'update_job', `Updated job ${target.refCode}.`, id, target.refCode),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true };
  },

  transitionJobStatus: (id, status, note) => {
    const db = get().db;
    const job = db.jobs.find((j) => j.id === id);
    if (!job) return { ok: false, error: 'Job not found.' };
    const ts = nowISO();
    const receivedDate = status === 'received' && !job.receivedDate ? todayISO() : job.receivedDate;
    set((state) => ({
      db: persist({
        ...state.db,
        jobs: state.db.jobs.map((j) =>
          j.id === id
            ? {
                ...j,
                status,
                receivedDate,
                updatedAt: ts,
                chainOfRecord: [
                  ...j.chainOfRecord,
                  {
                    id: generateId('cor'),
                    timestamp: ts,
                    actor: state.db.preferences.activeUserName,
                    event: `Status → ${status.replace('_', ' ')}`,
                    note: note || `Transitioned to ${status.replace('_', ' ')}.`,
                  },
                ],
              }
            : j
        ),
        instruments: state.db.instruments.map((i) => {
          if (i.id !== job.instrumentId) return i;
          if (status === 'received' || status === 'in_progress' || status === 'pending_review') {
            return { ...i, status: 'in_job', updatedAt: ts };
          }
          if (status === 'cancelled' || status === 'rejected') {
            const d = daysUntil(i.dueDate);
            const fallback = d !== null && d < 0 ? 'overdue' : d !== null && d <= state.db.settings.dueSoonDays ? 'due_soon' : 'active';
            return { ...i, status: fallback, updatedAt: ts };
          }
          return i;
        }),
        activityLog: [
          logEntry(state.db, 'jobs', 'transition_job', `Moved ${job.refCode} to ${status.replace('_', ' ')}.`, id, job.refCode),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true };
  },

  toggleArchiveJob: (id) => {
    const db = get().db;
    const target = db.jobs.find((j) => j.id === id);
    if (!target) return { ok: false, error: 'Job not found.' };
    const nextArchived = !target.archived;
    set((state) => ({
      db: persist({
        ...state.db,
        jobs: state.db.jobs.map((j) => (j.id === id ? { ...j, archived: nextArchived, updatedAt: nowISO() } : j)),
        activityLog: [
          logEntry(state.db, 'jobs', nextArchived ? 'archive_job' : 'restore_job', `${nextArchived ? 'Archived' : 'Restored'} job ${target.refCode}.`, id, target.refCode),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true };
  },

  // ── REFERENCE STANDARDS ───────────────────────────────────────────────────
  addStandard: (input) => {
    const db = get().db;
    const label = input.standardIdLabel.trim();
    if (!label) return { ok: false, error: 'Standard ID label is required.' };
    if (db.standards.some((s) => s.standardIdLabel.toLowerCase() === label.toLowerCase() && !s.archived)) {
      return { ok: false, error: `Standard ID "${label}" already exists.` };
    }
    const refCode = input.refCode?.trim() || nextRefCode(db.settings.numbering.standardPrefix, db.standards.map((s) => s.refCode));
    const days = daysUntil(input.validUntilDate);
    const computedStatus =
      input.recordedStatus === 'quarantined' || input.recordedStatus === 'archived'
        ? input.recordedStatus
        : days !== null && days < 0
        ? 'expired'
        : days !== null && days <= db.settings.dueSoonDays
        ? 'expiring_soon'
        : 'active';
    const ts = nowISO();
    const record: ReferenceStandard = {
      ...input,
      id: generateId('std'),
      refCode,
      standardIdLabel: label,
      recordedStatus: computedStatus,
      createdAt: ts,
      updatedAt: ts,
    };
    set((state) => ({
      db: persist({
        ...state.db,
        standards: [record, ...state.db.standards],
        activityLog: [
          logEntry(state.db, 'standards', 'create_standard', `Added reference standard ${record.standardIdLabel} (${record.refCode}).`, record.id, record.refCode),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true, data: record };
  },

  updateStandard: (id, patch) => {
    const db = get().db;
    const target = db.standards.find((s) => s.id === id);
    if (!target) return { ok: false, error: 'Reference standard not found.' };
    set((state) => ({
      db: persist({
        ...state.db,
        standards: state.db.standards.map((s) => (s.id === id ? { ...s, ...patch, updatedAt: nowISO() } : s)),
        activityLog: [
          logEntry(state.db, 'standards', 'update_standard', `Updated reference standard ${target.standardIdLabel}.`, id, target.refCode),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true };
  },

  toggleArchiveStandard: (id) => {
    const db = get().db;
    const target = db.standards.find((s) => s.id === id);
    if (!target) return { ok: false, error: 'Standard not found.' };
    const nextArchived = !target.archived;
    set((state) => ({
      db: persist({
        ...state.db,
        standards: state.db.standards.map((s) =>
          s.id === id
            ? { ...s, archived: nextArchived, recordedStatus: nextArchived ? 'archived' : 'active', updatedAt: nowISO() }
            : s
        ),
        activityLog: [
          logEntry(state.db, 'standards', nextArchived ? 'archive_standard' : 'restore_standard', `${nextArchived ? 'Archived' : 'Restored'} standard ${target.standardIdLabel}.`, id, target.refCode),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true };
  },

  // ── READINGS ──────────────────────────────────────────────────────────────
  addReading: (input) => {
    const db = get().db;
    const job = db.jobs.find((j) => j.id === input.jobId);
    if (!job) return { ok: false, error: 'Selected job does not exist.' };
    if (!input.parameter.trim()) return { ok: false, error: 'Parameter label is required.' };
    if (!input.enteredObservation.trim()) return { ok: false, error: 'Entered observation is required.' };
    if (input.toleranceValue !== null && input.toleranceValue < 0) {
      return { ok: false, error: 'User-entered tolerance must be nonnegative.' };
    }
    const calc = computeReadingArithmetic(input.nominalValue, input.enteredObservation, input.toleranceValue);
    const refCode = nextRefCode(db.settings.numbering.readingPrefix, db.readings.map((r) => r.refCode));
    const ts = nowISO();
    const record: ReadingEntry = {
      id: generateId('rdg'),
      refCode,
      jobId: input.jobId,
      parameter: input.parameter.trim(),
      nominalValue: input.nominalValue,
      enteredObservation: input.enteredObservation.trim(),
      numericObservation: calc.numericObservation,
      unit: input.unit,
      toleranceValue: input.toleranceValue,
      toleranceLabel: input.toleranceValue !== null ? `±${input.toleranceValue} ${input.unit}` : 'Manual review',
      difference: calc.difference,
      comparison: calc.comparison,
      recorder: input.recorder || db.preferences.activeUserName,
      recordedAt: ts,
      standardId: input.standardId,
      notes: input.notes,
      createdAt: ts,
      updatedAt: ts,
    };
    set((state) => ({
      db: persist({
        ...state.db,
        readings: [record, ...state.db.readings],
        jobs: state.db.jobs.map((j) =>
          j.id === job.id && (j.status === 'scheduled' || j.status === 'received')
            ? {
                ...j,
                status: 'in_progress',
                updatedAt: ts,
                chainOfRecord: [
                  ...j.chainOfRecord,
                  { id: generateId('cor'), timestamp: ts, actor: state.db.preferences.activeUserName, event: 'Reading logged', note: `${record.refCode}: ${record.parameter}` },
                ],
              }
            : j
        ),
        activityLog: [
          logEntry(state.db, 'readings', 'create_reading', `Logged reading ${record.refCode} for ${job.refCode} (${record.parameter}).`, record.id, record.refCode),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true, data: record };
  },

  updateReading: (id, patch) => {
    const db = get().db;
    const target = db.readings.find((r) => r.id === id);
    if (!target) return { ok: false, error: 'Reading not found.' };
    const nextNominal = patch.nominalValue ?? target.nominalValue;
    const nextObs = patch.enteredObservation ?? target.enteredObservation;
    const nextTol = patch.toleranceValue !== undefined ? patch.toleranceValue : target.toleranceValue;
    const nextUnit = patch.unit ?? target.unit;
    if (nextTol !== null && nextTol < 0) return { ok: false, error: 'Tolerance must be nonnegative.' };
    const calc = computeReadingArithmetic(nextNominal, nextObs, nextTol);
    set((state) => ({
      db: persist({
        ...state.db,
        readings: state.db.readings.map((r) =>
          r.id === id
            ? {
                ...r,
                ...patch,
                nominalValue: nextNominal,
                enteredObservation: nextObs,
                numericObservation: calc.numericObservation,
                unit: nextUnit,
                toleranceValue: nextTol,
                toleranceLabel: nextTol !== null ? `±${nextTol} ${nextUnit}` : 'Manual review',
                difference: calc.difference,
                comparison: calc.comparison,
                updatedAt: nowISO(),
              }
            : r
        ),
        activityLog: [
          logEntry(state.db, 'readings', 'update_reading', `Updated reading ${target.refCode}.`, id, target.refCode),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true };
  },

  deleteReading: (id) => {
    const db = get().db;
    const target = db.readings.find((r) => r.id === id);
    if (!target) return { ok: false, error: 'Reading not found.' };
    set((state) => ({
      db: persist({
        ...state.db,
        readings: state.db.readings.filter((r) => r.id !== id),
        activityLog: [
          logEntry(state.db, 'readings', 'delete_reading', `Removed worksheet reading ${target.refCode}.`, id, target.refCode),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true };
  },

  // ── REVIEWS & CERTIFICATE RECORDS ─────────────────────────────────────────
  upsertReview: (input) => {
    const db = get().db;
    const job = db.jobs.find((j) => j.id === input.jobId);
    if (!job) return { ok: false, error: 'Linked job does not exist.' };
    const readingsCount = db.readings.filter((r) => r.jobId === job.id).length;
    const ts = nowISO();
    const existing = input.id ? db.reviews.find((r) => r.id === input.id) : db.reviews.find((r) => r.jobId === job.id && !r.archived);

    if (existing) {
      const nextVerNum = existing.revisions.length + (input.finalize ? 1 : 0);
      const nextVersion = input.finalize ? `v${nextVerNum}.0` : existing.version;
      const nextStatus: ReviewRecord['status'] = input.finalize
        ? existing.status === 'finalized_demo'
          ? 'amended'
          : 'finalized_demo'
        : 'in_review';
      const updated: ReviewRecord = {
        ...existing,
        reviewer: input.reviewer,
        enteredDisposition: input.enteredDisposition,
        reviewDate: input.reviewDate,
        certificateDraftId: input.certificateDraftId?.trim() || existing.certificateDraftId,
        amendmentReason: input.amendmentReason ?? existing.amendmentReason,
        notes: input.notes,
        version: nextVersion,
        status: nextStatus,
        updatedAt: ts,
        revisions: [
          ...existing.revisions,
          {
            version: nextVersion,
            savedAt: ts,
            actor: input.reviewer || db.preferences.activeUserName,
            disposition: input.enteredDisposition,
            reason: input.amendmentReason || (input.finalize ? 'Finalized DEMO review record' : 'Updated draft review'),
            readingsSnapshotCount: readingsCount,
          },
        ],
      };

      const nextJobStatus: JobStatus =
        input.finalize && input.enteredDisposition === 'accepted_record'
          ? 'approved'
          : input.finalize && input.enteredDisposition === 'rejected_record'
          ? 'rejected'
          : 'pending_review';

      set((state) => ({
        db: persist({
          ...state.db,
          reviews: state.db.reviews.map((r) => (r.id === existing.id ? updated : r)),
          jobs: state.db.jobs.map((j) =>
            j.id === job.id
              ? {
                  ...j,
                  status: nextJobStatus,
                  updatedAt: ts,
                  chainOfRecord: [
                    ...j.chainOfRecord,
                    {
                      id: generateId('cor'),
                      timestamp: ts,
                      actor: input.reviewer,
                      event: `Review ${nextStatus === 'finalized_demo' || nextStatus === 'amended' ? 'finalized' : 'updated'}`,
                      note: `Disposition: ${input.enteredDisposition.replace(/_/g, ' ')}`,
                    },
                  ],
                }
              : j
          ),
          activityLog: [
            logEntry(state.db, 'reviews', 'update_review', `Saved review ${updated.refCode} (${updated.version}) for ${job.refCode}.`, updated.id, updated.refCode),
            ...state.db.activityLog,
          ].slice(0, 200),
        }),
      }));
      return { ok: true, data: updated };
    }

    const refCode = nextRefCode(db.settings.numbering.reviewPrefix, db.reviews.map((r) => r.refCode));
    const draftId = input.certificateDraftId?.trim() || `DEMO-CERT-${new Date().getFullYear()}-${refCode.split('-')[1] ?? '100'}`;
    const version = input.finalize ? 'v1.0' : 'v0.1';
    const record: ReviewRecord = {
      id: generateId('rev'),
      refCode,
      jobId: job.id,
      reviewer: input.reviewer,
      enteredDisposition: input.enteredDisposition,
      reviewDate: input.reviewDate,
      certificateDraftId: draftId,
      version,
      amendmentReason: input.amendmentReason || '',
      status: input.finalize ? 'finalized_demo' : 'in_review',
      notes: input.notes,
      createdAt: ts,
      updatedAt: ts,
      revisions: [
        {
          version,
          savedAt: ts,
          actor: input.reviewer,
          disposition: input.enteredDisposition,
          reason: input.amendmentReason || 'Initial review record created',
          readingsSnapshotCount: readingsCount,
        },
      ],
    };

    const nextJobStatus: JobStatus =
      input.finalize && input.enteredDisposition === 'accepted_record'
        ? 'approved'
        : input.finalize && input.enteredDisposition === 'rejected_record'
        ? 'rejected'
        : 'pending_review';

    set((state) => ({
      db: persist({
        ...state.db,
        reviews: [record, ...state.db.reviews],
        jobs: state.db.jobs.map((j) =>
          j.id === job.id
            ? {
                ...j,
                status: nextJobStatus,
                updatedAt: ts,
                chainOfRecord: [
                  ...j.chainOfRecord,
                  {
                    id: generateId('cor'),
                    timestamp: ts,
                    actor: input.reviewer,
                    event: 'Review recorded',
                    note: `${record.certificateDraftId} (${input.enteredDisposition.replace(/_/g, ' ')})`,
                  },
                ],
              }
            : j
        ),
        activityLog: [
          logEntry(state.db, 'reviews', 'create_review', `Created review ${record.refCode} for ${job.refCode}.`, record.id, record.refCode),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true, data: record };
  },

  toggleArchiveReview: (id) => {
    const db = get().db;
    const target = db.reviews.find((r) => r.id === id);
    if (!target) return { ok: false, error: 'Review record not found.' };
    const nextArchived = !target.archived;
    set((state) => ({
      db: persist({
        ...state.db,
        reviews: state.db.reviews.map((r) => (r.id === id ? { ...r, archived: nextArchived, updatedAt: nowISO() } : r)),
        activityLog: [
          logEntry(state.db, 'reviews', nextArchived ? 'archive_review' : 'restore_review', `${nextArchived ? 'Archived' : 'Restored'} review ${target.refCode}.`, id, target.refCode),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true };
  },

  // ── RELEASE & BILLING ─────────────────────────────────────────────────────
  upsertBilling: (input) => {
    const db = get().db;
    const job = db.jobs.find((j) => j.id === input.jobId);
    if (!job) return { ok: false, error: 'Linked job not found.' };
    const instrument = db.instruments.find((i) => i.id === job.instrumentId);
    if (!instrument) return { ok: false, error: 'Linked instrument not found.' };
    if (input.serviceFee < 0) return { ok: false, error: 'Service fee cannot be negative.' };

    if (input.markReleased && db.settings.requireReviewBeforeRelease) {
      const hasApprovedReview = db.reviews.some(
        (r) => r.jobId === job.id && !r.archived && r.enteredDisposition === 'accepted_record' && (r.status === 'finalized_demo' || r.status === 'amended')
      );
      if (!hasApprovedReview) {
        return {
          ok: false,
          error: 'Workflow rule requires a finalized "Accepted Record" review before releasing this job.',
        };
      }
    }

    const ts = nowISO();
    const existing = input.id
      ? db.billings.find((b) => b.id === input.id)
      : db.billings.find((b) => b.jobId === job.id && b.status !== 'voided' && b.status !== 'reversed');

    const fee = round2(input.serviceFee);
    const paid = existing ? round2(existing.paid) : 0;
    const balance = round2(Math.max(0, fee - paid));
    const derivedStatus: ReleaseBillingRecord['status'] =
      existing && (existing.status === 'voided' || existing.status === 'reversed')
        ? existing.status
        : balance === 0 && fee > 0
        ? 'paid'
        : paid > 0
        ? 'partially_paid'
        : input.markReleased
        ? 'invoiced'
        : 'draft';

    const renewalDate = input.renewalDate || addMonthsToDate(input.releaseDate || todayISO(), instrument.intervalMonths || db.settings.defaultIntervalMonths);

    const record: ReleaseBillingRecord = existing
      ? {
          ...existing,
          handoverNote: input.handoverNote,
          releaseDate: input.releaseDate || (input.markReleased ? todayISO() : existing.releaseDate),
          serviceFee: fee,
          invoiceNumber: input.invoiceNumber?.trim() || existing.invoiceNumber,
          balance,
          renewalDate,
          status: derivedStatus,
          notes: input.notes,
          updatedAt: ts,
        }
      : {
          id: generateId('bil'),
          refCode: nextRefCode('BIL', db.billings.map((b) => b.refCode)),
          jobId: job.id,
          instrumentId: instrument.id,
          clientId: job.clientId,
          handoverNote: input.handoverNote,
          releaseDate: input.releaseDate || (input.markReleased ? todayISO() : ''),
          serviceFee: fee,
          invoiceNumber: input.invoiceNumber?.trim() || nextRefCode(db.settings.numbering.invoicePrefix, db.billings.map((b) => b.invoiceNumber)),
          paid: 0,
          balance: fee,
          renewalDate,
          status: input.markReleased ? 'invoiced' : 'draft',
          payments: [],
          currency: db.settings.currency,
          taxLabel: 'Demo Fee (No live tax calc)',
          notes: input.notes,
          createdAt: ts,
          updatedAt: ts,
        };

    set((state) => ({
      db: persist({
        ...state.db,
        billings: existing
          ? state.db.billings.map((b) => (b.id === existing.id ? record : b))
          : [record, ...state.db.billings],
        jobs: input.markReleased
          ? state.db.jobs.map((j) =>
              j.id === job.id
                ? {
                    ...j,
                    status: 'released',
                    updatedAt: ts,
                    chainOfRecord: [
                      ...j.chainOfRecord,
                      {
                        id: generateId('cor'),
                        timestamp: ts,
                        actor: state.db.preferences.activeUserName,
                        event: 'Released & invoiced',
                        note: `${record.invoiceNumber} — Next entered due date: ${renewalDate}`,
                      },
                    ],
                  }
                : j
            )
          : state.db.jobs,
        instruments:
          input.markReleased && state.db.settings.autoUpdateInstrumentDueOnRelease
            ? state.db.instruments.map((i) =>
                i.id === instrument.id
                  ? {
                      ...i,
                      lastDate: record.releaseDate || todayISO(),
                      dueDate: renewalDate,
                      status: 'active',
                      updatedAt: ts,
                    }
                  : i
              )
            : state.db.instruments,
        activityLog: [
          logEntry(
            state.db,
            'billing',
            input.markReleased ? 'release_billing' : 'save_billing',
            `${input.markReleased ? 'Released job' : 'Saved billing'} ${record.invoiceNumber} for ${job.refCode}.`,
            record.id,
            record.invoiceNumber
          ),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true, data: record };
  },

  addPayment: (billingId, entry) => {
    const db = get().db;
    const bil = db.billings.find((b) => b.id === billingId);
    if (!bil) return { ok: false, error: 'Billing record not found.' };
    if (bil.status === 'voided' || bil.status === 'reversed') {
      return { ok: false, error: `Cannot record payments on a ${bil.status} record.` };
    }
    if (entry.amount <= 0) return { ok: false, error: 'Payment amount must be greater than zero.' };
    if (entry.amount > bil.balance + 0.001) {
      return { ok: false, error: 'Payment amount exceeds the open balance.' };
    }
    const payment: PaymentEntry = { ...entry, id: generateId('pay'), amount: round2(entry.amount) };
    const nextPaid = round2(bil.paid + payment.amount);
    const nextBalance = round2(Math.max(0, bil.serviceFee - nextPaid));
    const nextStatus: ReleaseBillingRecord['status'] = nextBalance === 0 ? 'paid' : 'partially_paid';
    set((state) => ({
      db: persist({
        ...state.db,
        billings: state.db.billings.map((b) =>
          b.id === billingId
            ? {
                ...b,
                payments: [...b.payments, payment],
                paid: nextPaid,
                balance: nextBalance,
                status: nextStatus,
                updatedAt: nowISO(),
              }
            : b
        ),
        activityLog: [
          logEntry(state.db, 'billing', 'record_payment', `Logged simulated payment of ${payment.amount.toFixed(2)} ${bil.currency} on ${bil.invoiceNumber}.`, billingId, bil.invoiceNumber),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true };
  },

  voidOrReverseBilling: (billingId, mode, reason) => {
    const db = get().db;
    const bil = db.billings.find((b) => b.id === billingId);
    if (!bil) return { ok: false, error: 'Billing record not found.' };
    set((state) => ({
      db: persist({
        ...state.db,
        billings: state.db.billings.map((b) =>
          b.id === billingId
            ? {
                ...b,
                status: mode,
                notes: `${b.notes ? `${b.notes} | ` : ''}${mode.toUpperCase()}: ${reason}`,
                updatedAt: nowISO(),
              }
            : b
        ),
        activityLog: [
          logEntry(state.db, 'billing', `${mode}_billing`, `Marked ${bil.invoiceNumber} as ${mode}. Reason: ${reason}`, billingId, bil.invoiceNumber),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true };
  },

  // ── SETTINGS & BACKUP ─────────────────────────────────────────────────────
  updateSettings: (patch) => {
    set((state) => ({
      db: persist({
        ...state.db,
        settings: {
          ...state.db.settings,
          ...patch,
          numbering: patch.numbering ? { ...state.db.settings.numbering, ...patch.numbering } : state.db.settings.numbering,
          dictionaries: patch.dictionaries ? { ...state.db.settings.dictionaries, ...patch.dictionaries } : state.db.settings.dictionaries,
        },
        activityLog: [
          logEntry(state.db, 'settings', 'update_settings', 'Updated workspace configuration settings.'),
          ...state.db.activityLog,
        ].slice(0, 200),
      }),
    }));
    return { ok: true };
  },

  restoreDatabase: (newDb) => {
    set(() => ({ db: persist(newDb) }));
    return { ok: true };
  },

  resetDemoData: () => {
    const seed = createSeedDatabase();
    set(() => ({ db: persist(seed) }));
  },
}));
