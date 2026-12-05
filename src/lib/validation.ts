// Synchronized verbatim with firebase-blueprint.json constraints
export const BLUEPRINT_LIMITS = {
  UID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  HANDLE_MIN: 2,
  HANDLE_MAX: 32,
  HANDLE_PATTERN: /^[a-z0-9_.]+$/,
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 60,
  BIO_MAX: 240,
  URL_MAX: 500,
  EMAIL_MAX: 160,
  CAPTION_MAX: 600,
  CATEGORY_MAX: 40,
  COMMENT_MIN: 1,
  COMMENT_MAX: 500,
  CHAT_TITLE_MIN: 1,
  CHAT_TITLE_MAX: 80,
  CHAT_PARTICIPANTS_MAX: 10,
  MESSAGE_MIN: 1,
  MESSAGE_MAX: 1000,
  LAST_MESSAGE_MAX: 300,
  DURATION_MAX: 600,
} as const;

export function sanitizeHandle(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '')
    .slice(0, BLUEPRINT_LIMITS.HANDLE_MAX);
  if (cleaned.length >= BLUEPRINT_LIMITS.HANDLE_MIN) {
    return cleaned;
  }
  return `vybz${Math.floor(100 + Math.random() * 900)}`;
}

export function sanitizeText(raw: string, maxLength: number): string {
  return raw.trim().slice(0, maxLength);
}

export function sanitizeUrl(raw: string): string {
  return raw.trim().slice(0, BLUEPRINT_LIMITS.URL_MAX);
}

export function generateSafeId(prefix = 'id'): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'id';
  const rand = Math.random().toString(36).slice(2, 10);
  return `${cleanPrefix}_${Date.now()}_${rand}`.slice(0, BLUEPRINT_LIMITS.UID_MAX);
}

export function formatRelativeTime(ts: unknown, fallbackLabel?: string): string {
  if (fallbackLabel) return fallbackLabel;
  if (!ts) return 'Just now';
  let ms: number | null = null;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    ms = (ts as { toMillis: () => number }).toMillis();
  } else if (ts instanceof Date) {
    ms = ts.getTime();
  } else if (typeof ts === 'number') {
    ms = ts;
  }
  if (!ms) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
