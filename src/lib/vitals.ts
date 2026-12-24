// Display limits and formatting shared by every screen that shows vitals.
//
// `low` / `high` mirror ALERT_RANGES in server/index.js, so a value is marked
// High or Low on screen exactly when the server would raise an alert for it.
// Keep the two in step if either changes.

export type VitalKey = 'HR' | 'Pulse' | 'SpO2' | 'ABP' | 'PAP' | 'EtCO2' | 'awRR';

interface VitalSpec {
  name: string;
  unit: string;
  low: number;
  high: number;
  /** Blood pressures arrive as "systolic/diastolic"; this is the part with limits. */
  part?: 'systolic' | 'diastolic';
}

export const VITALS: Record<VitalKey, VitalSpec> = {
  HR: { name: 'Heart rate', unit: 'bpm', low: 60, high: 100 },
  SpO2: { name: 'SpO₂', unit: '%', low: 90, high: 100 },
  ABP: { name: 'Arterial BP', unit: 'mmHg', low: 90, high: 140, part: 'systolic' },
  awRR: { name: 'Resp. rate', unit: '/min', low: 12, high: 20 },
  EtCO2: { name: 'EtCO₂', unit: 'mmHg', low: 35, high: 45 },
  Pulse: { name: 'Pulse', unit: 'bpm', low: 60, high: 100 },
  PAP: { name: 'Pulmonary artery', unit: 'mmHg', low: 5, high: 15, part: 'diastolic' },
};

export type Flag = 'low' | 'high' | 'borderline' | null;

type Reading = number | string | null | undefined;

const limitedNumber = (key: VitalKey, value: Reading): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const { part } = VITALS[key];
  const text = String(value);
  // A bare number for a blood pressure is taken to be the part that has limits.
  const piece = part && text.includes('/') ? text.split('/')[part === 'systolic' ? 0 : 1] : text;
  const n = parseInt(piece ?? '', 10);
  return Number.isNaN(n) ? null : n;
};

export const vitalFlag = (key: VitalKey, value: Reading): Flag => {
  const n = limitedNumber(key, value);
  if (n === null) return null;
  const { low, high } = VITALS[key];
  if (n < low) return 'low';
  if (n > high) return 'high';
  // Amber "borderline" bands for readings still inside the alert limits.
  if ((key === 'HR' || key === 'Pulse') && (n < 70 || n > 90)) return 'borderline';
  if (key === 'SpO2' && n < 95) return 'borderline';
  return null;
};

export const isOutOfRange = (flag: Flag) => flag === 'low' || flag === 'high';

export const flagTextClass = (flag: Flag) =>
  isOutOfRange(flag) ? 'text-destructive font-semibold' : flag === 'borderline' ? 'text-warning' : '';

export const referenceText = (key: VitalKey) => {
  const { low, high, part } = VITALS[key];
  if (key === 'SpO2') return `≥ ${low}`;
  const range = `${low}–${high}`;
  if (part === 'systolic') return `Sys ${range}`;
  if (part === 'diastolic') return `Dia ${range}`;
  return range;
};

// Dates are written out (24 Dec 2026) and times are 24-hour, so day and month
// can never be read the wrong way round.
type When = string | number | Date;

export const formatTime = (when: When) =>
  new Date(when).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export const formatDate = (when: When) =>
  new Date(when).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

export const formatDateTime = (when: When) =>
  `${new Date(when).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}, ${formatTime(when)}`;

export const minutesSince = (when: When) => Math.max(0, Math.floor((Date.now() - new Date(when).getTime()) / 60_000));

export const timeSince = (when: When) => {
  const min = minutesSince(when);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h ago`;
  const days = Math.floor(min / (24 * 60));
  return `${days} day${days === 1 ? '' : 's'} ago`;
};

export const patientCode = (id: number | string) => `PAT-${String(id).padStart(4, '0')}`;

export const bedLabel = (bed: string | number | null | undefined) =>
  bed ? String(bed).replace(/Bed\s*/i, '') : '—';

/**
 * Evenly spaced chart ticks covering at least `low`..`high` and every plotted value.
 * The spacing widens in multiples of `step` so a stray reading can't crowd the axis.
 */
export const axisTicks = (values: unknown[], low: number, high: number, step: number) => {
  let min = low;
  let max = high;
  for (const raw of values) {
    const value = raw == null || raw === '' ? NaN : Number(raw);
    if (Number.isFinite(value)) {
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
  }
  const size = step * Math.max(1, Math.ceil((max - min) / step / 6));
  const from = Math.floor(min / size) * size;
  const to = Math.ceil(max / size) * size;
  return Array.from({ length: Math.round((to - from) / size) + 1 }, (_, i) => from + i * size);
};
