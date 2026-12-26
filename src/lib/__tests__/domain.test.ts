import { describe, expect, it } from 'vitest';
import { computeReadingArithmetic, nextRefCode, round2 } from '@/lib/utils';
import { validateBackupJson } from '@/lib/storage';
import { createSeedDatabase } from '@/data/seedData';

describe('LEO CalibrateX domain calculations', () => {
  it('computes within_tolerance when |observed - nominal| <= tolerance', () => {
    const res = computeReadingArithmetic(25, '25.02', 0.05);
    expect(res.numericObservation).toBe(25.02);
    expect(res.difference).toBe(0.02);
    expect(res.comparison).toBe('within_tolerance');
  });

  it('computes outside_tolerance when |observed - nominal| > tolerance', () => {
    const res = computeReadingArithmetic(15, '15.018', 0.01);
    expect(res.difference).toBe(0.018);
    expect(res.comparison).toBe('outside_tolerance');
  });

  it('handles non-numeric manual observations safely', () => {
    const res = computeReadingArithmetic(0, 'Label legible', 0.1);
    expect(res.numericObservation).toBeNull();
    expect(res.difference).toBeNull();
    expect(res.comparison).toBe('manual_only');
  });

  it('handles blank tolerance as manual_only while preserving arithmetic difference', () => {
    const res = computeReadingArithmetic(100, '100.4', null);
    expect(res.difference).toBe(0.4);
    expect(res.comparison).toBe('manual_only');
  });

  it('generates incrementing reference codes', () => {
    expect(nextRefCode('INS', ['INS-101', 'INS-110'])).toBe('INS-111');
    expect(nextRefCode('JOB', [])).toBe('JOB-101');
  });

  it('rounds currency reproducibly', () => {
    expect(round2(4500.126)).toBe(4500.13);
    expect(round2(1000 - 333.33)).toBe(666.67);
  });

  it('validates a seed backup snapshot and rejects broken foreign keys', () => {
    const seed = createSeedDatabase();
    const ok = validateBackupJson(JSON.stringify(seed));
    expect(ok.ok).toBe(true);

    const broken = {
      ...seed,
      instruments: [{ ...seed.instruments[0], clientId: 'missing_client_id' }],
    };
    const bad = validateBackupJson(JSON.stringify(broken));
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThan(0);
  });
});
