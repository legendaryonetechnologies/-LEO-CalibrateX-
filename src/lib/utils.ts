import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, parseISO, differenceInCalendarDays, isValid } from 'date-fns';
import type { ReadingComparison } from '@/types/domain';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(
  dateStr: string | undefined | null,
  pattern: string = 'dd MMM yyyy'
): string {
  if (!dateStr) return '—';
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return dateStr;
  return format(parsed, pattern);
}

export function formatDateTime(isoStr: string | undefined | null): string {
  if (!isoStr) return '—';
  const parsed = parseISO(isoStr);
  if (!isValid(parsed)) return isoStr;
  return format(parsed, 'dd MMM yyyy, HH:mm');
}

export function daysUntil(dateStr: string | undefined | null): number | null {
  if (!dateStr) return null;
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return differenceInCalendarDays(parsed, today);
}

export function formatCurrency(amount: number, currency: string = 'INR'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
    }).format(safe);
  } catch {
    return `${currency} ${safe.toFixed(2)}`;
  }
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function round4(value: number): number {
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

/**
 * Pure transparent arithmetic comparison for Readings & Worksheet.
 * No technical calibration instructions or automated certification.
 */
export function computeReadingArithmetic(
  nominalValue: number,
  enteredObservation: string,
  toleranceValue: number | null
): {
  numericObservation: number | null;
  difference: number | null;
  comparison: ReadingComparison;
} {
  const trimmed = enteredObservation.trim();
  const parsed = trimmed === '' ? NaN : Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return {
      numericObservation: null,
      difference: null,
      comparison: 'manual_only',
    };
  }
  const difference = round4(parsed - nominalValue);
  if (toleranceValue === null || !Number.isFinite(toleranceValue) || toleranceValue < 0) {
    return {
      numericObservation: parsed,
      difference,
      comparison: 'manual_only',
    };
  }
  const absDiff = Math.abs(difference);
  return {
    numericObservation: parsed,
    difference,
    comparison: absDiff <= toleranceValue ? 'within_tolerance' : 'outside_tolerance',
  };
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function nextRefCode(prefix: string, existingCodes: string[]): string {
  let maxNum = 100;
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`^${escaped}-(\\d+)$`);
  for (const code of existingCodes) {
    const m = code.match(regex);
    if (m) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${maxNum + 1}`;
}

export function addMonthsToDate(dateStr: string, months: number): string {
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) {
    const d = new Date();
    d.setMonth(d.getMonth() + months);
    return format(d, 'yyyy-MM-dd');
  }
  const d = new Date(parsed);
  d.setMonth(d.getMonth() + months);
  return format(d, 'yyyy-MM-dd');
}

export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function nowISO(): string {
  return new Date().toISOString();
}
