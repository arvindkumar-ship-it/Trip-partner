/**
 * All calendar logic works on plain 'YYYY-MM-DD' strings in the company's time
 * zone, so "today" on the website matches today in the office, wherever the
 * server runs.
 */

export const SITE_TIMEZONE = process.env.SITE_TIMEZONE || 'Asia/Kolkata';

export function todayIso(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: SITE_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000);
}

const dayMonth = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dayMonthYear = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' });

const asDate = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** 14 Dec 2026 */
export function formatDate(iso: string): string {
  return dayMonthYear.format(asDate(iso));
}

/** Sat, 14 Dec */
export function formatDateShort(iso: string): string {
  return `${weekday.format(asDate(iso))}, ${dayMonth.format(asDate(iso))}`;
}

/** 14 – 19 Dec 2026, or 28 Dec 2026 – 2 Jan 2027 across years */
export function formatRange(startIso: string, endIso: string): string {
  const start = asDate(startIso);
  const end = asDate(endIso);
  if (startIso === endIso) return formatDate(startIso);
  if (start.getUTCFullYear() !== end.getUTCFullYear()) return `${formatDate(startIso)} – ${formatDate(endIso)}`;
  if (start.getUTCMonth() === end.getUTCMonth()) return `${start.getUTCDate()} – ${formatDate(endIso)}`;
  return `${dayMonth.format(start)} – ${formatDate(endIso)}`;
}

/** Converts a stored SQLite UTC timestamp ('YYYY-MM-DD HH:MM:SS') to a Date. */
export function fromSqlTimestamp(value: string): Date {
  return new Date(`${value.replace(' ', 'T')}Z`);
}

export function formatTimestamp(value: string): string {
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: SITE_TIMEZONE }).format(fromSqlTimestamp(value));
}

export function timeAgo(value: string): string {
  const seconds = Math.max(0, Math.round((Date.now() - fromSqlTimestamp(value).getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return formatTimestamp(value);
}
