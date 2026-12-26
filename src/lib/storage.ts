import { z } from 'zod';
import type { AppDatabase } from '@/types/domain';
import { createSeedDatabase, SCHEMA_VERSION } from '@/data/seedData';

export const STORAGE_KEY = 'leo_calibratex_db_v1';

const backupSchema = z.object({
  schemaVersion: z.number().int().positive(),
  lastUpdated: z.string(),
  clients: z.array(z.object({ id: z.string(), refCode: z.string(), aliasName: z.string() }).passthrough()),
  instruments: z.array(z.object({ id: z.string(), refCode: z.string(), clientId: z.string(), instrumentIdLabel: z.string() }).passthrough()),
  jobs: z.array(z.object({ id: z.string(), refCode: z.string(), instrumentId: z.string(), clientId: z.string() }).passthrough()),
  standards: z.array(z.object({ id: z.string(), refCode: z.string(), standardIdLabel: z.string() }).passthrough()),
  readings: z.array(z.object({ id: z.string(), refCode: z.string(), jobId: z.string() }).passthrough()),
  reviews: z.array(z.object({ id: z.string(), refCode: z.string(), jobId: z.string() }).passthrough()),
  billings: z.array(z.object({ id: z.string(), refCode: z.string(), jobId: z.string() }).passthrough()),
  activityLog: z.array(z.any()),
  notifications: z.array(z.any()),
  settings: z.object({ companyName: z.string(), currency: z.string() }).passthrough(),
  preferences: z.object({ theme: z.enum(['light', 'dark']), activeRole: z.string() }).passthrough(),
});

export function loadDatabase(): AppDatabase {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedDatabase();
      saveDatabase(seed);
      return seed;
    }
    const parsed = JSON.parse(raw);
    const check = backupSchema.safeParse(parsed);
    if (!check.success) {
      console.warn('LEO CalibrateX: Stored data invalid, falling back to seed.', check.error);
      return createSeedDatabase();
    }
    return parsed as AppDatabase;
  } catch {
    return createSeedDatabase();
  }
}

export function saveDatabase(db: AppDatabase): void {
  try {
    const payload: AppDatabase = {
      ...db,
      schemaVersion: SCHEMA_VERSION,
      lastUpdated: new Date().toISOString(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.error('Failed to persist LEO CalibrateX data to localStorage:', err);
  }
}

export function validateBackupJson(jsonText: string): {
  ok: boolean;
  data?: AppDatabase;
  errors: string[];
} {
  try {
    const parsed = JSON.parse(jsonText);
    const result = backupSchema.safeParse(parsed);
    if (!result.success) {
      return {
        ok: false,
        errors: result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      };
    }
    const db = parsed as AppDatabase;
    const errors: string[] = [];
    const clientIds = new Set(db.clients.map((c) => c.id));
    const instrumentIds = new Set(db.instruments.map((i) => i.id));
    const jobIds = new Set(db.jobs.map((j) => j.id));

    for (const ins of db.instruments) {
      if (!clientIds.has(ins.clientId)) {
        errors.push(`Instrument ${ins.refCode} references missing client ID "${ins.clientId}".`);
      }
    }
    for (const job of db.jobs) {
      if (!instrumentIds.has(job.instrumentId)) {
        errors.push(`Job ${job.refCode} references missing instrument ID "${job.instrumentId}".`);
      }
      if (!clientIds.has(job.clientId)) {
        errors.push(`Job ${job.refCode} references missing client ID "${job.clientId}".`);
      }
    }
    for (const rdg of db.readings) {
      if (!jobIds.has(rdg.jobId)) {
        errors.push(`Reading ${rdg.refCode} references missing job ID "${rdg.jobId}".`);
      }
    }
    for (const rev of db.reviews) {
      if (!jobIds.has(rev.jobId)) {
        errors.push(`Review ${rev.refCode} references missing job ID "${rev.jobId}".`);
      }
    }
    for (const bil of db.billings) {
      if (!jobIds.has(bil.jobId)) {
        errors.push(`Billing ${bil.refCode} references missing job ID "${bil.jobId}".`);
      }
    }
    if (errors.length > 0) {
      return { ok: false, errors };
    }
    return { ok: true, data: db, errors: [] };
  } catch (e) {
    return {
      ok: false,
      errors: [e instanceof Error ? e.message : 'Invalid JSON file.'],
    };
  }
}

export function downloadJsonBackup(db: AppDatabase): void {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const datePart = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `leo-calibratex-backup-${datePart}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
