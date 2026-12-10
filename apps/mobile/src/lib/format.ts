import type { PublicUser } from '@yes-broker/schemas';

const pad = (n: number) => String(n).padStart(2, '0');

/** "14:05" */
export function formatTime(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const DAY_MS = 24 * 60 * 60 * 1000;

/** Chat ke beech din ka separator: "Today", "Yesterday", "8 Dec 2026" */
export function formatDay(iso: string, now = new Date()): string {
  const diff = Math.round((startOfDay(now) - startOfDay(new Date(iso))) / DAY_MS);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** Chat list: aaj ka time, kal "Yesterday", warna date */
export function formatListTime(iso: string, now = new Date()): string {
  const day = formatDay(iso, now);
  return day === 'Today' ? formatTime(iso) : day;
}

export function isSameDay(a: string, b: string): boolean {
  return startOfDay(new Date(a)) === startOfDay(new Date(b));
}

/** Naam na ho to number dikhao: "+91 98765 43210" */
export function displayName(user: Pick<PublicUser, 'name' | 'phone'>): string {
  if (user.name) return user.name;
  const m = /^\+91(\d{5})(\d{5})$/.exec(user.phone);
  return m ? `+91 ${m[1]} ${m[2]}` : user.phone;
}

export function initials(user: Pick<PublicUser, 'name' | 'phone'>): string {
  if (!user.name) return user.phone.slice(-2);
  const parts = user.name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '')
  ).toUpperCase();
}

export function lastSeenLabel(lastSeenAt: string | null, now = new Date()): string {
  if (!lastSeenAt) return '';
  const day = formatDay(lastSeenAt, now);
  return `last seen ${day === 'Today' ? 'today' : day === 'Yesterday' ? 'yesterday' : day} at ${formatTime(lastSeenAt)}`;
}
