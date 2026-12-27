/** Adds https:// when missing. Returns null for anything that is not a normal web address. */
export function normalizeWebsite(value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  const url = /^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`;
  return /^https?:\/\/[^\s/?#@]+\.[^\s/?#@.]{2,}([/?#]\S*)?$/i.test(url) ? url : null;
}

/** 48200 → "48.2K" */
export function compactNumber(value?: number | string | null): string {
  const number = Number(value ?? 0);
  if (!Number.isFinite(number)) return '0';
  for (const [limit, unit] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']] as const) {
    if (Math.abs(number) >= limit) return `${(number / limit).toFixed(1).replace(/\.0$/, '')}${unit}`;
  }
  return String(Math.round(number));
}

/** "UNDER_REVIEW" → "Under review" */
export function humanize(value?: string | null): string {
  const text = (value || '').replace(/[_-]+/g, ' ').trim().toLowerCase();
  return text ? text[0].toUpperCase() + text.slice(1) : '';
}

export const plural = (count: number, word: string, many = `${word}s`) => `${count} ${count === 1 ? word : many}`;

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** The server joins two sentences as `… submitted. for "Campaign"`. */
export const tidySystemText = (value?: string | null) => (value || 'You have an update.').replace(/\.\s+for "/g, ' for "');
