const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 86_400_000;

/** `YYYY-MM-DD` in the phone's own time zone. */
export const toDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** A bare `YYYY-MM-DD` means that calendar day locally, not midnight UTC. */
export function parseDate(value?: string | Date | null): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value?: string | Date | null, fallback = 'Not set'): string {
  const date = parseDate(value);
  return date ? `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}` : fallback;
}

export function formatShortDate(value?: string | Date | null, fallback = '—'): string {
  const date = parseDate(value);
  return date ? `${date.getDate()} ${MONTHS[date.getMonth()]}` : fallback;
}

export function formatTime(value?: string | Date | null): string {
  const date = parseDate(value);
  if (!date) return '';
  const hours = date.getHours();
  return `${hours % 12 || 12}:${String(date.getMinutes()).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
}

export const formatDateTime = (value?: string | Date | null) => (parseDate(value) ? `${formatDate(value)}, ${formatTime(value)}` : 'Not set');

/** Whole calendar days from today; negative when past. */
export function daysUntil(value?: string | Date | null, now = new Date()): number | null {
  const date = parseDate(value);
  if (!date) return null;
  const midnight = (day: Date) => Date.UTC(day.getFullYear(), day.getMonth(), day.getDate());
  return Math.round((midnight(date) - midnight(now)) / DAY_MS);
}

export function timeAgo(value?: string | Date | null, now = Date.now()): string {
  const date = parseDate(value);
  if (!date) return '';
  const minutes = Math.floor((now - date.getTime()) / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  if (minutes < 10_080) return `${Math.floor(minutes / 1440)}d ago`;
  return formatDate(date);
}

/** For chat lists: a time today, “Yesterday”, or a date. */
export function chatTime(value?: string | null, now = new Date()): string {
  const days = daysUntil(value, now);
  if (days === null) return '';
  return days === 0 ? formatTime(value) : days === -1 ? 'Yesterday' : formatShortDate(value);
}

export function dayLabel(value?: string | null, now = new Date()): string {
  const days = daysUntil(value, now);
  return days === 0 ? 'Today' : days === -1 ? 'Yesterday' : formatDate(value, '');
}

/** Six weeks of seven days; `null` pads days outside the month. */
export function monthGrid(month: Date): (Date | null)[][] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return Array.from({ length: 6 }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const day = week * 7 + weekday - first + 1;
      return day >= 1 && day <= days ? new Date(month.getFullYear(), month.getMonth(), day) : null;
    }),
  );
}
