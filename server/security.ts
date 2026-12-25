import crypto from 'node:crypto';
import path from 'node:path';
import type { Permission, UserRecord } from './types.ts';
import { UPLOADS_DIR } from './db.ts';

export function generateId(): string {
  return crypto.randomUUID();
}

export function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

export function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(storedHash, 'hex');
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 999999));
}

export function safeCompareHex(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

export function hasPermission(user: UserRecord, perm: Permission): boolean {
  if (user.status !== 'active') return false;
  if (user.role === 'owner') return true;
  if (user.role === 'user') return false;
  return user.permissions.includes(perm);
}

export function isStaffRole(user: UserRecord): boolean {
  return user.role === 'owner' || user.role === 'manager' || user.role === 'employee' || user.role === 'support';
}

export function sanitizeUser(user: UserRecord) {
  return {
    id: user.id,
    role: user.role,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    registrationType: user.registrationType,
    gender: user.gender,
    permissions: user.permissions,
    status: user.status,
    mfaEnabled: user.mfaEnabled,
    vipStatus: user.vipStatus,
    vipActivatedAt: user.vipActivatedAt,
    vipExpiresAt: user.vipExpiresAt,
    deletionRequestedAt: user.deletionRequestedAt,
    privacySettings: user.privacySettings,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function calculateAgeFromDob(dob: string): number {
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return 0;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const monthDiff = now.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

export function resolveSafeUploadPath(storedName: string): string | null {
  const cleanName = path.basename(storedName);
  if (!cleanName || cleanName !== storedName) return null;
  const resolved = path.resolve(UPLOADS_DIR, cleanName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return null;
  return resolved;
}

export function normalizeBangladeshPhone(raw: string): string {
  return raw.replace(/[^\d+]/g, '').trim();
}

export function parseDeviceLabel(userAgent: string): string {
  const ua = userAgent || '';
  let os = 'Unknown Device';
  if (/Android/i.test(ua)) os = 'Android Phone';
  else if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Windows/i.test(ua)) os = 'Windows PC';
  else if (/Macintosh|Mac OS/i.test(ua)) os = 'Mac';
  else if (/Linux/i.test(ua)) os = 'Linux PC';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  return `${os} · ${browser}`;
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function computeBangladeshServiceStatus(
  regularStart: number,
  regularEnd: number,
  vipStart: number,
  vipEnd: number
) {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  const decimalHour = hour + minute / 60;

  const formatHour = (h: number) => {
    const normalized = h % 24;
    if (normalized === 0) return '12:00 AM';
    if (normalized < 12) return `${normalized}:00 AM`;
    if (normalized === 12) return '12:00 PM';
    return `${normalized - 12}:00 PM`;
  };

  return {
    bangladeshTime: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    regularOpen: decimalHour >= regularStart && decimalHour < regularEnd,
    vipOpen: decimalHour >= vipStart && decimalHour < vipEnd,
    regularWindowLabel: `${formatHour(regularStart)} – ${formatHour(regularEnd)}`,
    vipWindowLabel: `${formatHour(vipStart)} – ${formatHour(vipEnd)}`,
  };
}

export function parseCookieHeader(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}
