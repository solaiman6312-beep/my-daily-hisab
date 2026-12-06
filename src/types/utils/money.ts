import { LanguageCode } from '../types/finance';

export const DHAKA_TIMEZONE = 'Asia/Dhaka';

/**
 * Convert user input string or number (in BDT) to exact integer poisha (1 BDT = 100 poisha).
 * Avoids floating-point rounding drift using string parsing.
 */
export function parseBDTToPoisha(raw: string | number): number {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return 0;
    return Math.round(raw * 100);
  }
  const cleaned = raw.replace(/[৳,\s]/g, '').trim();
  if (!cleaned) return 0;
  const match = cleaned.match(/^(-?)(\d*)(?:\.(\d*))?$/);
  if (!match) {
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
  }
  const sign = match[1] === '-' ? -1 : 1;
  const whole = match[2] ? parseInt(match[2], 10) : 0;
  const fracRaw = (match[3] || '').slice(0, 2).padEnd(2, '0');
  const frac = fracRaw ? parseInt(fracRaw, 10) : 0;
  return sign * (whole * 100 + frac);
}

/**
 * Convert integer poisha back to editable decimal BDT string (without symbol/commas).
 */
export function poishaToInputString(poisha: number): string {
  if (!poisha) return '';
  const abs = Math.abs(poisha);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const prefix = poisha < 0 ? '-' : '';
  if (frac === 0) return `${prefix}${whole}`;
  return `${prefix}${whole}.${frac.toString().padStart(2, '0')}`;
}

/**
 * Format integer poisha cleanly as BDT with ৳ symbol and commas.
 * Uses integer arithmetic to avoid floating point errors.
 */
export function formatBDT(
  poisha: number,
  options?: {
    showDecimals?: boolean;
    signed?: boolean;
    compact?: boolean;
  }
): string {
  const showDecimals = options?.showDecimals ?? false;
  const signed = options?.signed ?? false;

  const isNeg = poisha < 0;
  const abs = Math.abs(Math.round(poisha));
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;

  if (options?.compact && whole >= 100000) {
    const signStr = isNeg ? '-' : signed && poisha > 0 ? '+' : '';
    if (whole >= 10000000) {
      const val = (abs / 100 / 10000000).toFixed(2).replace(/\.00$/, '');
      return `${signStr}৳${val}Cr`;
    }
    if (whole >= 100000) {
      const val = (abs / 100 / 100000).toFixed(2).replace(/\.00$/, '');
      return `${signStr}৳${val}L`;
    }
  }

  const formattedWhole = whole.toLocaleString('en-US');
  const shouldShowFrac = frac !== 0 || showDecimals;
  const fracStr = shouldShowFrac ? `.${frac.toString().padStart(2, '0')}` : '';

  const signStr = isNeg ? '-' : signed && poisha > 0 ? '+' : '';
  return `${signStr}৳${formattedWhole}${fracStr}`;
}

/**
 * Get current date (YYYY-MM-DD) and time (HH:mm) in Asia/Dhaka timezone.
 */
export function getNowDhaka(): { date: string; time: string; iso: string } {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: DHAKA_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
    const year = get('year');
    const month = get('month');
    const day = get('day');
    let hour = get('hour');
    if (hour === '24') hour = '00';
    const minute = get('minute');

    return {
      date: `${year}-${month}-${day}`,
      time: `${hour}:${minute}`,
      iso: now.toISOString(),
    };
  } catch {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    return { date: `${y}-${m}-${d}`, time: `${hh}:${mm}`, iso: now.toISOString() };
  }
}

/**
 * Strictly format a YYYY-MM-DD (or ISO) string as DD/MM/YYYY.
 * Example: "2026-12-05" -> "05/12/2026"
 */
export function formatDateDDMMYYYY(dateStr: string): string {
  if (!dateStr) return '';
  const datePart = dateStr.slice(0, 10);
  const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateStr;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/**
 * Parse a strict DD/MM/YYYY input string into YYYY-MM-DD if valid, or null if invalid.
 */
export function parseDDMMYYYYToISO(raw: string): string | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (!match) return null;
  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const year = parseInt(match[3], 10);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function formatDisplayDate(dateStr: string, _language: LanguageCode = 'en'): string {
  return formatDateDDMMYYYY(dateStr);
}

export function formatShortDateChip(dateStr: string, _language: LanguageCode = 'en'): string {
  return formatDateDDMMYYYY(dateStr);
}

export function formatDisplayTime(timeStr: string): string {
  if (!timeStr) return '';
  const [hhRaw, mmRaw] = timeStr.split(':');
  const hh = parseInt(hhRaw, 10);
  const mm = parseInt(mmRaw, 10);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return timeStr;
  const period = hh >= 12 ? 'PM' : 'AM';
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${hour12}:${String(mm).padStart(2, '0')} ${period}`;
}

/**
 * Format an ISO timestamp strictly with DD/MM/YYYY date and Asia/Dhaka time.
 */
export function formatTimestamp(iso: string | null, language: LanguageCode = 'en'): string {
  if (!iso) return language === 'bn' ? 'কখনও না' : 'Never';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: DHAKA_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).formatToParts(dt);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
    const day = get('day');
    const month = get('month');
    const year = get('year');
    const hour = get('hour');
    const minute = get('minute');
    const dayPeriod = get('dayPeriod').toUpperCase();
    return `${day}/${month}/${year}, ${hour}:${minute} ${dayPeriod}`.trim();
  } catch {
    return formatDateDDMMYYYY(iso);
  }
}

/**
 * Human-friendly elapsed duration between a YYYY-MM-DD (or ISO) date and today in Dhaka.
 * e.g., "Today", "1 day", "23 days", "2 months", "1 year"
 */
export function formatElapsedDuration(dateOrIso: string, language: LanguageCode = 'en'): string {
  const datePart = dateOrIso.slice(0, 10);
  const today = getNowDhaka().date;
  const [y1, m1, d1] = datePart.split('-').map(Number);
  const [y2, m2, d2] = today.split('-').map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return '';

  const startMs = Date.UTC(y1, m1 - 1, d1);
  const endMs = Date.UTC(y2, m2 - 1, d2);
  const diffDays = Math.max(0, Math.floor((endMs - startMs) / (1000 * 60 * 60 * 24)));

  if (diffDays === 0) return language === 'bn' ? 'আজ' : 'Today';
  if (diffDays === 1) return language === 'bn' ? '১ দিন' : '1 day';
  if (diffDays < 30) return language === 'bn' ? `${diffDays} দিন` : `${diffDays} days`;

  const months = Math.floor(diffDays / 30);
  if (months === 1) return language === 'bn' ? '১ মাস' : '1 month';
  if (months < 12) return language === 'bn' ? `${months} মাস` : `${months} months`;

  const years = Math.floor(diffDays / 365);
  if (years <= 1) return language === 'bn' ? '১ বছর' : '1 year';
  return language === 'bn' ? `${years} বছর` : `${years} years`;
}

export function getMonthLabel(year: number, monthIndex0: number, language: LanguageCode = 'en'): string {
  const dt = new Date(Date.UTC(year, monthIndex0, 1, 12, 0, 0));
  return dt.toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function getShortMonthName(monthIndex0: number, language: LanguageCode = 'en'): string {
  const dt = new Date(Date.UTC(2026, monthIndex0, 1, 12, 0, 0));
  return dt.toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-US', {
    month: 'short',
    timeZone: 'UTC',
  });
}
