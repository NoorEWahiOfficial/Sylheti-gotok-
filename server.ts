import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { z } from 'zod';
import { loadDb, saveDb, nextCode, UPLOADS_DIR, replaceDbFromBackup } from './server/db.ts';
import {
  generateId,
  hashPassword,
  verifyPassword,
  generateSessionToken,
  hashToken,
  generateOtpCode,
  safeCompareHex,
  hasPermission,
  isStaffRole,
  sanitizeUser,
  calculateAgeFromDob,
  resolveSafeUploadPath,
  normalizeBangladeshPhone,
  parseDeviceLabel,
  escapeCsvCell,
  computeBangladeshServiceStatus,
  parseCookieHeader,
} from './server/security.ts';
import {
  ALL_PERMISSIONS,
  type BiodataRecord,
  type BiodataStatus,
  type DocumentCategory,
  type Permission,
  type SessionRecord,
  type UserRecord,
  type UserRole,
  type DatabaseSchema,
  type ServiceType,
  type ServicePackageRecord,
  type AdvertisementRecord,
  type FaqItem,
} from './server/types.ts';
import {
  runSylhetiGotokAssistant,
  draftBiodataSummaryWithAi,
  draftFamilyIntroductionWithAi,
  buildAnonymizedSummary,
} from './server/ai.ts';

const PORT = Number(process.env.PORT || 3000);
const SESSION_COOKIE_NAME = 'sg_session';
const SESSION_TTL_DAYS = 14;
const ALLOWED_MIME_MAP: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '4mb' }));

// Security headers (no X-Frame-Options to stay iframe-friendly in preview)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Helper: extend Request with auth context
interface AuthedRequest extends Request {
  user?: UserRecord;
  session?: SessionRecord;
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function extractToken(req: Request): { token: string | null; fromCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return { token, fromCookie: false };
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return { token: cookies[SESSION_COOKIE_NAME], fromCookie: true };
  }
  return { token: null, fromCookie: false };
}

function setSessionCookie(res: Response, token: string): void {
  const maxAge = SESSION_TTL_DAYS * 24 * 60 * 60;
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function logAudit(
  db: DatabaseSchema,
  actor: Pick<UserRecord, 'id' | 'fullName' | 'role'>,
  action: string,
  targetType: string,
  targetId: string,
  details: string,
  ip: string
): void {
  db.auditLogs.unshift({
    id: generateId(),
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    action,
    targetType,
    targetId,
    details,
    ip,
    timestamp: new Date().toISOString(),
  });
  if (db.auditLogs.length > 2000) {
    db.auditLogs.length = 2000;
  }
}

function pushNotification(
  db: DatabaseSchema,
  userId: string,
  titleBn: string,
  titleEn: string,
  messageBn: string,
  messageEn: string,
  type: DatabaseSchema['notifications'][number]['type']
): void {
  db.notifications.unshift({
    id: generateId(),
    userId,
    titleBn,
    titleEn,
    messageBn,
    messageEn,
    type,
    readBy: [],
    createdAt: new Date().toISOString(),
  });
  if (db.notifications.length > 1000) {
    db.notifications.length = 1000;
  }
}

function syncVipExpiry(db: DatabaseSchema): void {
  const now = Date.now();
  const oneDayMs = 86400000;
  let changed = false;
  for (const user of db.users) {
    if (user.vipStatus === 'active' && user.vipExpiresAt) {
      const expMs = new Date(user.vipExpiresAt).getTime();
      if (expMs < now) {
        user.vipStatus = 'expired';
        user.updatedAt = new Date().toISOString();
        pushNotification(
          db,
          user.id,
          'ভিআইপি মেয়াদ শেষ হয়েছে',
          'VIP Membership Expired',
          'আপনার ভিআইপি মেম্বারশিপের মেয়াদ শেষ হয়েছে। নবায়ন করতে পুনরায় বিকাশে পেমেন্ট করে ট্রানজেকশন আইডি জমা দিন।',
          'Your VIP membership has expired. Submit a bKash transaction ID to renew.',
          'vip'
        );
        changed = true;
      } else if (expMs - now <= 3 * oneDayMs && user.role === 'user') {
        const daysLeft = Math.max(1, Math.ceil((expMs - now) / oneDayMs));
        const recentReminder = db.notifications.some(
          (n) =>
            n.userId === user.id &&
            n.type === 'vip' &&
            n.titleEn === 'VIP Expiring Soon' &&
            now - new Date(n.createdAt).getTime() < oneDayMs
        );
        if (!recentReminder) {
          pushNotification(
            db,
            user.id,
            'ভিআইপি মেয়াদ শীঘ্রই শেষ হচ্ছে',
            'VIP Expiring Soon',
            `আপনার ভিআইপি সদস্যপদের আর মাত্র ${daysLeft} দিন বাকি আছে। নিরবচ্ছিন্ন সেবার জন্য এখনই নবায়ন করুন।`,
            `Your VIP membership expires in ${daysLeft} day(s). Renew early to keep priority matchmaking.`,
            'vip'
          );
          changed = true;
        }
      }
    }
  }
  for (const b of db.biodatas) {
    if (b.promotedUntil && new Date(b.promotedUntil).getTime() < now) {
      b.promotedUntil = undefined;
      b.updatedAt = new Date().toISOString();
      changed = true;
    }
  }
  if (changed) saveDb(db);
}

function checkCsrfForCookie(req: Request, fromCookie: boolean): boolean {
  if (!fromCookie) return true;
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
  if (req.headers['x-requested-with'] === 'SylhetiGotok') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (origin && host) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return false;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const { token, fromCookie } = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'অনুগ্রহ করে প্রথমে লগইন করুন। (Please sign in first.)' });
    return;
  }
  if (!checkCsrfForCookie(req, fromCookie)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }
  const db = loadDb();
  syncVipExpiry(db);
  const hashed = hashToken(token);
  const session = db.sessions.find((s) => s.tokenHash === hashed && !s.revoked);
  if (!session) {
    res.status(401).json({ error: 'সেশন শেষ হয়েছে। পুনরায় লগইন করুন। (Session expired.)' });
    return;
  }
  const user = db.users.find((u) => u.id === session.userId);
  if (!user || user.status === 'suspended') {
    res.status(403).json({ error: 'আপনার অ্যাকাউন্টটি সাময়িকভাবে স্থগিত। (Account suspended.)' });
    return;
  }
  session.lastActiveAt = new Date().toISOString();
  req.user = user;
  req.session = session;
  next();
}

function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const { token } = extractToken(req);
  if (!token) {
    next();
    return;
  }
  const db = loadDb();
  const hashed = hashToken(token);
  const session = db.sessions.find((s) => s.tokenHash === hashed && !s.revoked);
  if (session) {
    const user = db.users.find((u) => u.id === session.userId && u.status === 'active');
    if (user) {
      req.user = user;
      req.session = session;
    }
  }
  next();
}

function requireOwner(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'owner') {
    res.status(403).json({ error: 'শুধুমাত্র মূল মালিক (Owner Super Admin) এটি করতে পারবেন।' });
    return;
  }
  next();
}

function requireStaff(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || !isStaffRole(req.user)) {
    res.status(403).json({ error: 'প্রশাসনিক অনুমতি প্রয়োজন। (Admin access required.)' });
    return;
  }
  next();
}

function requireAnyPermission(perms: Permission[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (req.user.role === 'owner' || perms.some((p) => hasPermission(req.user!, p))) {
      next();
      return;
    }
    res.status(403).json({ error: 'এই বিভাগের জন্য আপনার অনুমতি নেই। (Permission denied.)' });
  };
}

function computeBiodataCompletion(data: Partial<BiodataRecord>): number {
  const fields: (keyof BiodataRecord)[] = [
    'fullName',
    'dob',
    'gender',
    'religion',
    'maritalStatus',
    'presentAddress',
    'permanentAddress',
    'district',
    'upazila',
    'phone',
    'educationLevel',
    'institution',
    'occupation',
    'fatherName',
    'motherName',
    'familyBackground',
    'guardianName',
    'prefEducation',
    'prefDistrict',
    'additionalExpectations',
  ];
  const filled = fields.filter((f) => {
    const val = data[f];
    return typeof val === 'string' ? val.trim().length > 0 : Boolean(val);
  }).length;
  return Math.round((filled / fields.length) * 100);
}

// Configure Multer for private uploads
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_MAP[file.mimetype] || '.bin';
    cb(null, `${generateId()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_MAP[file.mimetype]) {
      cb(new Error('শুধুমাত্র JPG, PNG, WEBP ছবি অথবা PDF ফাইল আপলোড করা যাবে।'));
      return;
    }
    cb(null, true);
  },
});

// ======================== PUBLIC INFO ========================

app.get('/api/public/info', (_req, res) => {
  const db = loadDb();
  syncVipExpiry(db);
  const serviceStatus = computeBangladeshServiceStatus(
    db.settings.regularStartHour,
    db.settings.regularEndHour,
    db.settings.vipStartHour,
    db.settings.vipEndHour
  );
  const ownerExists = db.users.some((u) => u.role === 'owner');
  res.json({
    ownerExists,
    googleSignInEnabled: Boolean(process.env.GOOGLE_OAUTH_CLIENT_ID),
    settings: {
      appName: db.settings.appName,
      contactPhone: db.settings.contactPhone,
      whatsappPhone: db.settings.whatsappPhone,
      bkashNumber: db.settings.bkashNumber,
      secondaryBkashNumber: db.settings.secondaryBkashNumber || '',
      bkashGatewayMode: db.settings.bkashGatewayMode || 'manual',
      vipFee: db.settings.vipFee,
      vipDurationDays: db.settings.vipDurationDays,
      regularStartHour: db.settings.regularStartHour,
      regularEndHour: db.settings.regularEndHour,
      vipStartHour: db.settings.vipStartHour,
      vipEndHour: db.settings.vipEndHour,
      aiEnabled: db.settings.aiEnabled,
      cms: db.settings.cms,
    },
    packages: db.servicePackages.filter((p) => p.active),
    ads: db.advertisements.filter((a) => a.active),
    serviceStatus,
    stats: {
      totalProfiles: db.biodatas.length,
      approvedProfiles: db.biodatas.filter((b) =>
        ['Approved', 'Suitable Match Found', 'Family Introduction', 'Completed'].includes(b.status)
      ).length,
      completedMatches: db.biodatas.filter((b) => b.status === 'Completed').length,
    },
  });
});

const matchRequestSchema = z.object({
  requesterName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(24),
  preferredGender: z.enum(['Bride', 'Groom']),
  preferredAgeRange: z.string().trim().min(1).max(40),
  preferredDistrict: z.string().trim().min(1).max(80),
  preferredEducation: z.string().trim().max(120).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

app.post('/api/public/match-requests', optionalAuth, (req: AuthedRequest, res) => {
  const parsed = matchRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'সঠিক তথ্য পূরণ করুন।', issues: parsed.error.issues });
    return;
  }
  const db = loadDb();
  const record = {
    id: generateId(),
    userId: req.user?.id,
    ...parsed.data,
    phone: normalizeBangladeshPhone(parsed.data.phone),
    status: 'New' as const,
    createdAt: new Date().toISOString(),
  };
  db.matchRequests.unshift(record);
  const owners = db.users.filter((u) => u.role === 'owner' || u.permissions.includes('matchmaking_assist'));
  for (const admin of owners) {
    pushNotification(
      db,
      admin.id,
      'নতুন ম্যাচমেকিং অনুরোধ',
      'New Matchmaking Request',
      `${record.requesterName} (${record.preferredGender === 'Bride' ? 'পাত্রী' : 'পাত্র'}, ${record.preferredDistrict}) ম্যাচমেকিং অনুরোধ পাঠিয়েছেন।`,
      `${record.requesterName} submitted a matchmaking request for ${record.preferredGender} in ${record.preferredDistrict}.`,
      'introduction'
    );
  }
  saveDb(db);
  res.status(201).json({ ok: true, id: record.id });
});

const contactTicketSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(24),
  subject: z.string().trim().min(2).max(160),
  message: z.string().trim().min(5).max(2000),
});

app.post('/api/public/contact', optionalAuth, (req: AuthedRequest, res) => {
  const parsed = contactTicketSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'সবগুলো ঘর সঠিকভাবে পূরণ করুন।' });
    return;
  }
  const db = loadDb();
  const now = new Date().toISOString();
  const ticket = {
    id: generateId(),
    userId: req.user?.id,
    name: parsed.data.name,
    phone: normalizeBangladeshPhone(parsed.data.phone),
    subject: parsed.data.subject,
    message: parsed.data.message,
    status: 'Open' as const,
    replies: [],
    createdAt: now,
    updatedAt: now,
  };
  db.supportTickets.unshift(ticket);
  const admins = db.users.filter((u) => u.role === 'owner' || u.permissions.includes('customer_service'));
  for (const a of admins) {
    pushNotification(
      db,
      a.id,
      'নতুন গ্রাহক বার্তা',
      'New Support Message',
      `${ticket.name}: ${ticket.subject}`,
      `${ticket.name}: ${ticket.subject}`,
      'support'
    );
  }
  saveDb(db);
  res.status(201).json({ ok: true, id: ticket.id });
});

// ======================== AUTH & FIRST-TIME OWNER SETUP ========================

app.get('/api/auth/setup-status', (_req, res) => {
  const db = loadDb();
  const ownerExists = db.users.some((u) => u.role === 'owner');
  res.json({ ownerExists });
});

const ownerSetupSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(8).max(24),
  password: z.string().min(10).max(128),
  mfaEnabled: z.boolean().optional().default(true),
  deviceKey: z.string().trim().min(8).max(128).optional(),
  recoverySecret: z.string().optional(),
});

app.post('/api/auth/setup-owner', (req, res) => {
  const parsed = ownerSetupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'কমপক্ষে ১০ অক্ষরের শক্তিশালী পাসওয়ার্ড ও সঠিক তথ্য দিন।' });
    return;
  }
  const db = loadDb();
  const ownerExists = db.users.some((u) => u.role === 'owner');
  if (ownerExists) {
    const envSecret = process.env.OWNER_RECOVERY_SECRET?.trim();
    if (!envSecret || parsed.data.recoverySecret !== envSecret) {
      res.status(403).json({
        error: 'মূল মালিক (Owner Super Admin) অ্যাকাউন্ট ইতিমধ্যেই তৈরি করা হয়েছে।',
      });
      return;
    }
  }
  const now = new Date().toISOString();
  const { salt, hash } = hashPassword(parsed.data.password);
  const deviceKey = parsed.data.deviceKey || generateId();
  const owner: UserRecord = {
    id: generateId(),
    role: 'owner',
    fullName: parsed.data.fullName,
    email: parsed.data.email.toLowerCase(),
    phone: normalizeBangladeshPhone(parsed.data.phone),
    passwordHash: hash,
    passwordSalt: salt,
    permissions: [...ALL_PERMISSIONS],
    status: 'active',
    mfaEnabled: parsed.data.mfaEnabled,
    trustedDeviceKeys: [deviceKey],
    vipStatus: 'active',
    privacySettings: { hidePhoto: true, hidePhone: true, allowMatchSuggestions: false },
    createdAt: now,
    updatedAt: now,
  };
  db.users.unshift(owner);

  const rawToken = generateSessionToken();
  const session: SessionRecord = {
    id: generateId(),
    userId: owner.id,
    tokenHash: hashToken(rawToken),
    deviceKey,
    deviceLabel: parseDeviceLabel(req.headers['user-agent'] || ''),
    userAgent: req.headers['user-agent'] || '',
    ip: getClientIp(req),
    trusted: true,
    revoked: false,
    createdAt: now,
    lastActiveAt: now,
  };
  db.sessions.unshift(session);
  logAudit(db, owner, 'OWNER_CLAIMED', 'user', owner.id, 'Initial Owner Super Admin account created', getClientIp(req));
  pushNotification(
    db,
    owner.id,
    'স্বাগতম মালিক — সুপার অ্যাডমিন চালু হয়েছে',
    'Owner Super Admin Initialized',
    'আপনার মূল মালিক অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে। এখন আপনি ম্যানেজার, কর্মী, বায়োডাটা ও পেমেন্ট সম্পূর্ণ নিয়ন্ত্রণ করতে পারবেন।',
    'Your Owner Super Admin account is active with full control over staff, biodatas, payments, and devices.',
    'registration'
  );
  saveDb(db);
  setSessionCookie(res, rawToken);
  res.status(201).json({
    token: rawToken,
    user: sanitizeUser(owner),
    sessionId: session.id,
  });
});

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160).optional().or(z.literal('')),
  phone: z.string().trim().min(8).max(24),
  password: z.string().min(8).max(128),
  registrationType: z.enum(['bride', 'groom', 'guardian']),
  gender: z.enum(['Female', 'Male']),
  dob: z.string().trim().min(8).max(20),
  deviceKey: z.string().trim().min(8).max(128).optional(),
});

app.post('/api/auth/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'সঠিক নাম, ফোন নম্বর, জন্মতারিখ ও কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড দিন।' });
    return;
  }
  const age = calculateAgeFromDob(parsed.data.dob);
  if (parsed.data.registrationType !== 'guardian' && age < 18) {
    res.status(400).json({
      error: 'বিবাহ নিবন্ধনের জন্য বয়স কমপক্ষে ১৮ বছর হতে হবে। (Only adults aged 18+ may register.)',
    });
    return;
  }
  const db = loadDb();
  const normalizedPhone = normalizeBangladeshPhone(parsed.data.phone);
  const normalizedEmail = (parsed.data.email || '').toLowerCase();
  const existing = db.users.find(
    (u) => u.phone === normalizedPhone || (normalizedEmail && u.email && u.email === normalizedEmail)
  );
  if (existing) {
    res.status(409).json({ error: 'এই ফোন নম্বর বা ইমেইল দিয়ে ইতিমধ্যেই অ্যাকাউন্ট খোলা হয়েছে।' });
    return;
  }
  const now = new Date().toISOString();
  const { salt, hash } = hashPassword(parsed.data.password);
  const deviceKey = parsed.data.deviceKey || generateId();
  const user: UserRecord = {
    id: generateId(),
    role: 'user',
    fullName: parsed.data.fullName,
    email: normalizedEmail,
    phone: normalizedPhone,
    passwordHash: hash,
    passwordSalt: salt,
    registrationType: parsed.data.registrationType,
    gender: parsed.data.gender,
    permissions: [],
    status: 'active',
    mfaEnabled: false,
    trustedDeviceKeys: [deviceKey],
    vipStatus: 'free',
    privacySettings: {
      hidePhoto: false,
      hidePhone: true,
      allowMatchSuggestions: true,
    },
    createdAt: now,
    updatedAt: now,
  };
  db.users.unshift(user);

  const rawToken = generateSessionToken();
  const session: SessionRecord = {
    id: generateId(),
    userId: user.id,
    tokenHash: hashToken(rawToken),
    deviceKey,
    deviceLabel: parseDeviceLabel(req.headers['user-agent'] || ''),
    userAgent: req.headers['user-agent'] || '',
    ip: getClientIp(req),
    trusted: true,
    revoked: false,
    createdAt: now,
    lastActiveAt: now,
  };
  db.sessions.unshift(session);
  pushNotification(
    db,
    user.id,
    'নিবন্ধন সফল হয়েছে',
    'Registration Successful',
    'সিলেটি ঘটকে আপনার অ্যাকাউন্ট তৈরি হয়েছে। এখন আপনার সম্পূর্ণ বায়োডাটা, ছবি এবং সিভি আপলোড করুন।',
    'Your Sylheti Gotok account is ready. Please submit your biodata, photograph, and CV.',
    'registration'
  );
  const owners = db.users.filter((u) => u.role === 'owner');
  for (const owner of owners) {
    pushNotification(
      db,
      owner.id,
      'নতুন সদস্য নিবন্ধন',
      'New Member Registration',
      `${user.fullName} (${parsed.data.registrationType}) নতুন অ্যাকাউন্ট খুলেছেন।`,
      `${user.fullName} registered as ${parsed.data.registrationType}.`,
      'registration'
    );
  }
  saveDb(db);
  setSessionCookie(res, rawToken);
  res.status(201).json({
    token: rawToken,
    user: sanitizeUser(user),
    sessionId: session.id,
  });
});

const loginSchema = z.object({
  identifier: z.string().trim().min(3).max(160),
  password: z.string().min(1).max(128),
  deviceKey: z.string().trim().min(8).max(128).optional(),
});

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'ইমেইল/ফোন নম্বর ও পাসওয়ার্ড দিন।' });
    return;
  }
  const db = loadDb();
  const identRaw = parsed.data.identifier.trim().toLowerCase();
  const identPhone = normalizeBangladeshPhone(parsed.data.identifier);
  const user = db.users.find(
    (u) => (u.email && u.email.toLowerCase() === identRaw) || u.phone === identPhone
  );
  const ip = getClientIp(req);
  const userAgent = req.headers['user-agent'] || '';
  const deviceLabel = parseDeviceLabel(userAgent);
  const deviceKey = parsed.data.deviceKey || `dev-${generateId()}`;

  if (!user || !verifyPassword(parsed.data.password, user.passwordSalt, user.passwordHash)) {
    if (user) {
      db.loginHistory.unshift({
        id: generateId(),
        userId: user.id,
        identifier: parsed.data.identifier,
        deviceLabel,
        ip,
        userAgent,
        status: 'failed',
        timestamp: new Date().toISOString(),
      });
      saveDb(db);
    }
    res.status(401).json({ error: 'ভুল ইমেইল/ফোন নম্বর অথবা পাসওয়ার্ড।' });
    return;
  }

  if (user.status === 'suspended') {
    res.status(403).json({ error: 'এই অ্যাকাউন্টটি স্থগিত করা হয়েছে। মালিকের সাথে যোগাযোগ করুন।' });
    return;
  }

  const isTrustedDevice = user.trustedDeviceKeys.includes(deviceKey);
  if (user.mfaEnabled && !isTrustedDevice) {
    const otpCode = generateOtpCode();
    const otpRecord = {
      id: generateId(),
      userId: user.id,
      codeHash: hashToken(otpCode),
      purpose: 'login_mfa' as const,
      deviceKey,
      deviceLabel,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      used: false,
      createdAt: new Date().toISOString(),
    };
    db.otpCodes.unshift(otpRecord);
    db.loginHistory.unshift({
      id: generateId(),
      userId: user.id,
      identifier: parsed.data.identifier,
      deviceLabel,
      ip,
      userAgent,
      status: 'mfa_required',
      timestamp: new Date().toISOString(),
    });
    saveDb(db);
    // In free-tier mode without paid SMS/SMTP gateway, deliver OTP notice via response for preview verification
    res.json({
      mfaRequired: true,
      challengeId: otpRecord.id,
      deviceLabel,
      deliveryNotice: otpCode,
      message:
        'নতুন ডিভাইস থেকে লগইন শনাক্ত হয়েছে। নিরাপত্তা যাচাইয়ের জন্য ৬-অঙ্কের OTP কোড দিন।',
    });
    return;
  }

  const now = new Date().toISOString();
  const rawToken = generateSessionToken();
  const session: SessionRecord = {
    id: generateId(),
    userId: user.id,
    tokenHash: hashToken(rawToken),
    deviceKey,
    deviceLabel,
    userAgent,
    ip,
    trusted: isTrustedDevice,
    revoked: false,
    createdAt: now,
    lastActiveAt: now,
  };
  db.sessions.unshift(session);
  db.loginHistory.unshift({
    id: generateId(),
    userId: user.id,
    identifier: parsed.data.identifier,
    deviceLabel,
    ip,
    userAgent,
    status: 'success',
    timestamp: now,
  });
  if (db.loginHistory.length > 500) db.loginHistory.length = 500;
  saveDb(db);
  setSessionCookie(res, rawToken);
  res.json({
    token: rawToken,
    user: sanitizeUser(user),
    sessionId: session.id,
  });
});

const verifyMfaSchema = z.object({
  challengeId: z.string().trim().min(10),
  code: z.string().trim().length(6),
  trustDevice: z.boolean().optional().default(true),
});

app.post('/api/auth/verify-mfa', (req, res) => {
  const parsed = verifyMfaSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'সঠিক ৬-অঙ্কের OTP কোড দিন।' });
    return;
  }
  const db = loadDb();
  const otp = db.otpCodes.find((o) => o.id === parsed.data.challengeId && o.purpose === 'login_mfa' && !o.used);
  if (!otp || new Date(otp.expiresAt).getTime() < Date.now()) {
    res.status(400).json({ error: 'OTP কোড মেয়াদোত্তীর্ণ বা অবৈধ।' });
    return;
  }
  if (!safeCompareHex(hashToken(parsed.data.code), otp.codeHash)) {
    res.status(401).json({ error: 'ভুল OTP কোড।' });
    return;
  }
  const user = db.users.find((u) => u.id === otp.userId);
  if (!user || user.status === 'suspended') {
    res.status(403).json({ error: 'অ্যাকাউন্ট পাওয়া যায়নি বা স্থগিত।' });
    return;
  }
  otp.used = true;
  const deviceKey = otp.deviceKey || generateId();
  if (parsed.data.trustDevice && !user.trustedDeviceKeys.includes(deviceKey)) {
    user.trustedDeviceKeys.push(deviceKey);
  }
  const now = new Date().toISOString();
  const rawToken = generateSessionToken();
  const session: SessionRecord = {
    id: generateId(),
    userId: user.id,
    tokenHash: hashToken(rawToken),
    deviceKey,
    deviceLabel: otp.deviceLabel || parseDeviceLabel(req.headers['user-agent'] || ''),
    userAgent: req.headers['user-agent'] || '',
    ip: getClientIp(req),
    trusted: parsed.data.trustDevice,
    revoked: false,
    createdAt: now,
    lastActiveAt: now,
  };
  db.sessions.unshift(session);
  db.loginHistory.unshift({
    id: generateId(),
    userId: user.id,
    identifier: user.email || user.phone,
    deviceLabel: session.deviceLabel,
    ip: session.ip,
    userAgent: session.userAgent,
    status: 'success',
    timestamp: now,
  });
  logAudit(db, user, 'MFA_DEVICE_VERIFIED', 'session', session.id, `Verified device: ${session.deviceLabel}`, session.ip);
  saveDb(db);
  setSessionCookie(res, rawToken);
  res.json({
    token: rawToken,
    user: sanitizeUser(user),
    sessionId: session.id,
  });
});

app.post('/api/auth/request-password-reset', (req, res) => {
  const identifier = String(req.body?.identifier || '').trim();
  if (!identifier) {
    res.status(400).json({ error: 'ইমেইল বা ফোন নম্বর দিন।' });
    return;
  }
  const db = loadDb();
  const identLower = identifier.toLowerCase();
  const identPhone = normalizeBangladeshPhone(identifier);
  const user = db.users.find((u) => (u.email && u.email.toLowerCase() === identLower) || u.phone === identPhone);
  if (!user) {
    res.json({ ok: true, message: 'যদি অ্যাকাউন্টটি থাকে, তবে রিসেট কোড তৈরি হয়েছে।' });
    return;
  }
  const otpCode = generateOtpCode();
  const otp = {
    id: generateId(),
    userId: user.id,
    codeHash: hashToken(otpCode),
    purpose: 'password_reset' as const,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    used: false,
    createdAt: new Date().toISOString(),
  };
  db.otpCodes.unshift(otp);
  saveDb(db);
  res.json({
    ok: true,
    challengeId: otp.id,
    deliveryNotice: otpCode,
    message: 'রিসেট OTP তৈরি হয়েছে (ফ্রি টিয়ার প্রিভিউ ডেলিভারি)।',
  });
});

const resetPasswordSchema = z.object({
  challengeId: z.string().trim().min(10),
  code: z.string().trim().length(6),
  newPassword: z.string().min(8).max(128),
});

app.post('/api/auth/reset-password', (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'সঠিক ৬-অঙ্কের কোড ও কমপক্ষে ৮ অক্ষরের নতুন পাসওয়ার্ড দিন।' });
    return;
  }
  const db = loadDb();
  const otp = db.otpCodes.find((o) => o.id === parsed.data.challengeId && o.purpose === 'password_reset' && !o.used);
  if (!otp || new Date(otp.expiresAt).getTime() < Date.now()) {
    res.status(400).json({ error: 'কোড মেয়াদোত্তীর্ণ বা অবৈধ।' });
    return;
  }
  if (!safeCompareHex(hashToken(parsed.data.code), otp.codeHash)) {
    res.status(401).json({ error: 'ভুল OTP কোড।' });
    return;
  }
  const user = db.users.find((u) => u.id === otp.userId);
  if (!user) {
    res.status(404).json({ error: 'অ্যাকাউন্ট পাওয়া যায়নি।' });
    return;
  }
  if (user.role === 'owner' && parsed.data.newPassword.length < 10) {
    res.status(400).json({ error: 'মালিক অ্যাকাউন্টের পাসওয়ার্ড কমপক্ষে ১০ অক্ষরের হতে হবে।' });
    return;
  }
  otp.used = true;
  const { salt, hash } = hashPassword(parsed.data.newPassword);
  user.passwordSalt = salt;
  user.passwordHash = hash;
  user.updatedAt = new Date().toISOString();
  // Revoke existing sessions on password reset
  for (const s of db.sessions) {
    if (s.userId === user.id) s.revoked = true;
  }
  logAudit(db, user, 'PASSWORD_RESET', 'user', user.id, 'Password recovered via OTP', getClientIp(req));
  saveDb(db);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({
    user: sanitizeUser(req.user!),
    sessionId: req.session!.id,
  });
});

app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const s = db.sessions.find((item) => item.id === req.session!.id);
  if (s) {
    s.revoked = true;
    saveDb(db);
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  const minLen = req.user!.role === 'owner' ? 10 : 8;
  if (newPassword.length < minLen) {
    res.status(400).json({ error: `নতুন পাসওয়ার্ড কমপক্ষে ${minLen} অক্ষরের হতে হবে।` });
    return;
  }
  const db = loadDb();
  const user = db.users.find((u) => u.id === req.user!.id);
  if (!user || !verifyPassword(currentPassword, user.passwordSalt, user.passwordHash)) {
    res.status(400).json({ error: 'বর্তমান পাসওয়ার্ড সঠিক নয়।' });
    return;
  }
  const { salt, hash } = hashPassword(newPassword);
  user.passwordSalt = salt;
  user.passwordHash = hash;
  user.updatedAt = new Date().toISOString();
  logAudit(db, user, 'PASSWORD_CHANGED', 'user', user.id, 'User updated password', getClientIp(req));
  saveDb(db);
  res.json({ ok: true });
});

app.patch('/api/auth/settings', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const user = db.users.find((u) => u.id === req.user!.id);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  if (typeof req.body?.fullName === 'string' && req.body.fullName.trim().length >= 2) {
    user.fullName = req.body.fullName.trim().slice(0, 120);
  }
  if (typeof req.body?.mfaEnabled === 'boolean') {
    user.mfaEnabled = req.body.mfaEnabled;
  }
  if (req.body?.privacySettings && typeof req.body.privacySettings === 'object') {
    user.privacySettings = {
      hidePhoto: Boolean(req.body.privacySettings.hidePhoto),
      hidePhone: Boolean(req.body.privacySettings.hidePhone),
      allowMatchSuggestions: Boolean(req.body.privacySettings.allowMatchSuggestions),
    };
  }
  user.updatedAt = new Date().toISOString();
  saveDb(db);
  res.json({ user: sanitizeUser(user) });
});

app.get('/api/auth/sessions', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const sessions = db.sessions
    .filter((s) => s.userId === req.user!.id && !s.revoked)
    .map((s) => ({
      id: s.id,
      deviceLabel: s.deviceLabel,
      ip: s.ip,
      trusted: s.trusted,
      createdAt: s.createdAt,
      lastActiveAt: s.lastActiveAt,
      isCurrent: s.id === req.session!.id,
    }));
  res.json({ sessions });
});

app.post('/api/auth/sessions/:sessionId/trust', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const s = db.sessions.find((item) => item.id === req.params.sessionId && item.userId === req.user!.id && !item.revoked);
  const user = db.users.find((u) => u.id === req.user!.id);
  if (!s || !user) {
    res.status(404).json({ error: 'সেশন পাওয়া যায়নি।' });
    return;
  }
  s.trusted = true;
  if (!user.trustedDeviceKeys.includes(s.deviceKey)) {
    user.trustedDeviceKeys.push(s.deviceKey);
  }
  saveDb(db);
  res.json({ ok: true });
});

app.delete('/api/auth/sessions/:sessionId', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const s = db.sessions.find((item) => item.id === req.params.sessionId && item.userId === req.user!.id);
  if (!s) {
    res.status(404).json({ error: 'সেশন পাওয়া যায়নি।' });
    return;
  }
  s.revoked = true;
  db.loginHistory.unshift({
    id: generateId(),
    userId: req.user!.id,
    identifier: req.user!.email || req.user!.phone,
    deviceLabel: s.deviceLabel,
    ip: getClientIp(req),
    userAgent: req.headers['user-agent'] || '',
    status: 'revoked',
    timestamp: new Date().toISOString(),
  });
  logAudit(db, req.user!, 'SESSION_REVOKED', 'session', s.id, `Remote logout: ${s.deviceLabel}`, getClientIp(req));
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/auth/sessions/revoke-others', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  let count = 0;
  for (const s of db.sessions) {
    if (s.userId === req.user!.id && s.id !== req.session!.id && !s.revoked) {
      s.revoked = true;
      count++;
    }
  }
  logAudit(db, req.user!, 'REVOKE_OTHER_SESSIONS', 'user', req.user!.id, `Revoked ${count} other devices`, getClientIp(req));
  saveDb(db);
  res.json({ ok: true, revokedCount: count });
});

app.get('/api/auth/login-history', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const history = db.loginHistory.filter((h) => h.userId === req.user!.id).slice(0, 50);
  res.json({ history });
});

app.post('/api/account/request-deletion', requireAuth, (req: AuthedRequest, res) => {
  if (req.user!.role === 'owner') {
    res.status(400).json({ error: 'মূল মালিক অ্যাকাউন্ট মুছে ফেলা যাবে না।' });
    return;
  }
  const db = loadDb();
  const user = db.users.find((u) => u.id === req.user!.id);
  if (!user) {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  user.status = 'deletion_requested';
  user.deletionRequestedAt = new Date().toISOString();
  const owners = db.users.filter((u) => u.role === 'owner');
  for (const owner of owners) {
    pushNotification(
      db,
      owner.id,
      'অ্যাকাউন্ট মুছে ফেলার অনুরোধ',
      'Account Deletion Request',
      `${user.fullName} (${user.phone}) অ্যাকাউন্ট মুছে ফেলার অনুরোধ জানিয়েছেন।`,
      `${user.fullName} requested account deletion.`,
      'support'
    );
  }
  logAudit(db, user, 'ACCOUNT_DELETION_REQUESTED', 'user', user.id, 'User requested account deletion', getClientIp(req));
  saveDb(db);
  res.json({ ok: true, user: sanitizeUser(user) });
});

// ======================== USER BIODATA ========================

const biodataSchema = z.object({
  registrationType: z.enum(['bride', 'groom', 'guardian']),
  fullName: z.string().trim().min(2).max(120),
  dob: z.string().trim().min(8).max(20),
  gender: z.enum(['Female', 'Male']),
  religion: z.string().trim().min(2).max(60),
  maritalStatus: z.string().trim().min(2).max(60),
  height: z.string().trim().max(40).optional().default(''),
  presentAddress: z.string().trim().min(2).max(300),
  permanentAddress: z.string().trim().min(2).max(300),
  district: z.string().trim().min(2).max(80),
  upazila: z.string().trim().min(1).max(80),
  phone: z.string().trim().min(8).max(24),
  email: z.string().trim().max(160).optional().default(''),
  educationLevel: z.string().trim().min(2).max(120),
  institution: z.string().trim().min(2).max(200),
  qualifications: z.string().trim().max(400).optional().default(''),
  certificatesNote: z.string().trim().max(400).optional().default(''),
  occupation: z.string().trim().min(2).max(120),
  profession: z.string().trim().max(120).optional().default(''),
  workplace: z.string().trim().max(200).optional().default(''),
  incomeRange: z.string().trim().max(80).optional().default(''),
  fatherName: z.string().trim().min(2).max(120),
  motherName: z.string().trim().min(2).max(120),
  familyBackground: z.string().trim().max(1000).optional().default(''),
  familyOccupation: z.string().trim().max(200).optional().default(''),
  familyMembers: z.string().trim().max(120).optional().default(''),
  guardianName: z.string().trim().max(120).optional().default(''),
  guardianRelation: z.string().trim().max(80).optional().default(''),
  guardianPhone: z.string().trim().max(24).optional().default(''),
  prefAgeMin: z.coerce.number().int().min(18).max(80).default(18),
  prefAgeMax: z.coerce.number().int().min(18).max(85).default(40),
  prefEducation: z.string().trim().max(200).optional().default(''),
  prefProfession: z.string().trim().max(200).optional().default(''),
  prefDistrict: z.string().trim().max(120).optional().default(''),
  prefFamily: z.string().trim().max(400).optional().default(''),
  additionalExpectations: z.string().trim().max(1500).optional().default(''),
  consentToMatchmaking: z.boolean().refine((v) => v === true, {
    message: 'গোপনীয়তা নীতি ও মালিকের কাছে তথ্য জমা দেওয়ার সম্মতি প্রয়োজন।',
  }),
});

app.get('/api/biodata/me', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const biodata = db.biodatas.find((b) => b.userId === req.user!.id) || null;
  const documents = db.documents.filter((d) => d.userId === req.user!.id);
  const matchProgress = biodata
    ? db.matchLinks
        .filter((m) => m.brideBiodataId === biodata.id || m.groomBiodataId === biodata.id)
        .map((m) => ({
          id: m.id,
          stage: m.stage,
          updatedAt: m.updatedAt,
          // Never reveal partner PII before authorized consent
          brideConsent: m.brideConsent,
          groomConsent: m.groomConsent,
        }))
    : [];
  res.json({ biodata, documents, matchProgress });
});

app.post('/api/biodata/me', requireAuth, (req: AuthedRequest, res) => {
  const parsed = biodataSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'বায়োডাটার সকল প্রয়োজনীয় ঘর সঠিকভাবে পূরণ করুন।',
    });
    return;
  }
  const age = calculateAgeFromDob(parsed.data.dob);
  if (age < 18) {
    res.status(400).json({
      error: 'পাত্র/পাত্রীর বয়স অবশ্যই কমপক্ষে ১৮ বছর হতে হবে। (Must be 18 or older.)',
    });
    return;
  }
  const db = loadDb();
  const now = new Date().toISOString();
  const existing = db.biodatas.find((b) => b.userId === req.user!.id);
  if (existing) {
    Object.assign(existing, parsed.data, {
      age,
      phone: normalizeBangladeshPhone(parsed.data.phone),
      guardianPhone: normalizeBangladeshPhone(parsed.data.guardianPhone),
      updatedAt: now,
    });
    existing.completionPct = computeBiodataCompletion(existing);
    if (existing.status === 'Rejected') {
      existing.status = 'Pending';
    }
    saveDb(db);
    res.json({ biodata: existing });
    return;
  }
  const newBiodata: BiodataRecord = {
    id: generateId(),
    profileCode: nextCode(db, 'SG'),
    userId: req.user!.id,
    ...parsed.data,
    age,
    phone: normalizeBangladeshPhone(parsed.data.phone),
    guardianPhone: normalizeBangladeshPhone(parsed.data.guardianPhone),
    status: 'Pending',
    matchmakingNotes: '',
    completionPct: 0,
    createdAt: now,
    updatedAt: now,
  };
  newBiodata.completionPct = computeBiodataCompletion(newBiodata);
  db.biodatas.unshift(newBiodata);

  pushNotification(
    db,
    req.user!.id,
    'বায়োডাটা সফলভাবে জমা হয়েছে',
    'Biodata Submitted Successfully',
    `আপনার বায়োডাটা (${newBiodata.profileCode}) গোপনীয়ভাবে মালিকের ড্যাশবোর্ডে পাঠানো হয়েছে।`,
    `Your biodata (${newBiodata.profileCode}) was privately sent to the Owner dashboard for review.`,
    'biodata'
  );
  const staff = db.users.filter(
    (u) =>
      u.role === 'owner' ||
      u.role === 'manager' ||
      u.permissions.includes('biodata_review') ||
      u.permissions.includes('biodata_entry') ||
      u.permissions.includes('matchmaking_assist')
  );
  for (const s of staff) {
    pushNotification(
      db,
      s.id,
      'নতুন বায়োডাটা জমা পড়েছে',
      'New Biodata Submitted',
      `${newBiodata.profileCode} (${newBiodata.gender === 'Female' ? 'পাত্রী' : 'পাত্র'}, ${newBiodata.district}) পর্যালোচনার অপেক্ষায়।`,
      `${newBiodata.profileCode} (${newBiodata.gender}, ${newBiodata.district}) is pending review.`,
      'biodata'
    );
  }
  saveDb(db);
  res.status(201).json({ biodata: newBiodata });
});

app.delete('/api/biodata/me', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const idx = db.biodatas.findIndex((b) => b.userId === req.user!.id);
  if (idx === -1) {
    res.status(404).json({ error: 'কোনো বায়োডাটা পাওয়া যায়নি।' });
    return;
  }
  const [removed] = db.biodatas.splice(idx, 1);
  // Remove linked match links
  db.matchLinks = db.matchLinks.filter((m) => m.brideBiodataId !== removed.id && m.groomBiodataId !== removed.id);
  logAudit(db, req.user!, 'BIODATA_DELETED', 'biodata', removed.id, `User deleted ${removed.profileCode}`, getClientIp(req));
  saveDb(db);
  res.json({ ok: true });
});

// ======================== PRIVATE DOCUMENT UPLOADS ========================

app.get('/api/documents/me', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  res.json({ documents: db.documents.filter((d) => d.userId === req.user!.id) });
});

app.post('/api/documents/upload', requireAuth, (req: AuthedRequest, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message || 'ফাইল আপলোড ব্যর্থ হয়েছে।' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'কোনো ফাইল নির্বাচন করা হয়নি।' });
      return;
    }
    const categoryRaw = String(req.body?.category || 'profile_photo');
    const allowedCategories: DocumentCategory[] = [
      'profile_photo',
      'additional_photo',
      'biodata_pdf',
      'cv',
      'certificate',
    ];
    if (!allowedCategories.includes(categoryRaw as DocumentCategory)) {
      const safe = resolveSafeUploadPath(req.file.filename);
      if (safe && fs.existsSync(safe)) fs.unlinkSync(safe);
      res.status(400).json({ error: 'অবৈধ ফাইলের ধরন।' });
      return;
    }
    const category = categoryRaw as DocumentCategory;
    if (
      (category === 'profile_photo' || category === 'additional_photo') &&
      !req.file.mimetype.startsWith('image/')
    ) {
      const safe = resolveSafeUploadPath(req.file.filename);
      if (safe && fs.existsSync(safe)) fs.unlinkSync(safe);
      res.status(400).json({ error: 'ছবির জন্য অবশ্যই JPG, PNG অথবা WEBP ফাইল দিন।' });
      return;
    }

    const db = loadDb();
    // If replacing single profile_photo or cv or biodata_pdf, remove old file cleanly
    if (category === 'profile_photo' || category === 'cv' || category === 'biodata_pdf') {
      const existingIdx = db.documents.findIndex(
        (d) => d.userId === req.user!.id && d.category === category
      );
      if (existingIdx !== -1) {
        const [oldDoc] = db.documents.splice(existingIdx, 1);
        const oldPath = resolveSafeUploadPath(oldDoc.storedName);
        if (oldPath && fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }
    }

    const biodata = db.biodatas.find((b) => b.userId === req.user!.id);
    const docRecord = {
      id: generateId(),
      userId: req.user!.id,
      biodataId: biodata?.id,
      category,
      originalName: req.file.originalname.slice(0, 160),
      storedName: req.file.filename,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      verified: false,
      createdAt: new Date().toISOString(),
    };
    db.documents.unshift(docRecord);
    saveDb(db);
    res.status(201).json({ document: docRecord });
  });
});

app.get('/api/documents/:id/download', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const doc = db.documents.find((d) => d.id === req.params.id);
  if (!doc) {
    res.status(404).json({ error: 'ফাইলটি পাওয়া যায়নি।' });
    return;
  }
  const isOwner = req.user!.role === 'owner';
  const isSelf = doc.userId === req.user!.id;
  const canViewStaff =
    hasPermission(req.user!, 'biodata_review') ||
    (doc.category.includes('photo') && hasPermission(req.user!, 'photo_verification')) ||
    ((doc.category === 'cv' || doc.category === 'biodata_pdf' || doc.category === 'certificate') &&
      hasPermission(req.user!, 'cv_verification'));

  if (!isOwner && !isSelf && !canViewStaff) {
    res.status(403).json({ error: 'এই গোপনীয় ফাইল দেখার অনুমতি আপনার নেই।' });
    return;
  }
  const filePath = resolveSafeUploadPath(doc.storedName);
  if (!filePath || !fs.existsSync(filePath)) {
    res.status(404).json({ error: 'সার্ভারে ফাইলটি খুঁজে পাওয়া যায়নি।' });
    return;
  }
  res.setHeader('Content-Type', doc.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${doc.originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}"`);
  res.setHeader('Cache-Control', 'private, max-age=300');
  fs.createReadStream(filePath).pipe(res);
});

app.delete('/api/documents/:id', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const idx = db.documents.findIndex((d) => d.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'ফাইল পাওয়া যায়নি।' });
    return;
  }
  const doc = db.documents[idx];
  if (doc.userId !== req.user!.id && req.user!.role !== 'owner') {
    res.status(403).json({ error: 'অনুমতি নেই।' });
    return;
  }
  db.documents.splice(idx, 1);
  const safePath = resolveSafeUploadPath(doc.storedName);
  if (safePath && fs.existsSync(safePath)) fs.unlinkSync(safePath);
  saveDb(db);
  res.json({ ok: true });
});

// ======================== PAYMENTS (bKash) ========================

app.get('/api/payments/me', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  res.json({
    payments: db.payments.filter((p) => p.userId === req.user!.id),
    bkashNumber: db.settings.bkashNumber,
    secondaryBkashNumber: db.settings.secondaryBkashNumber || '',
    bkashGatewayMode: db.settings.bkashGatewayMode || 'manual',
    vipFee: db.settings.vipFee,
    vipDurationDays: db.settings.vipDurationDays,
    packages: db.servicePackages.filter((p) => p.active),
  });
});

const submitPaymentSchema = z.object({
  transactionId: z.string().trim().min(6).max(40),
  senderNumber: z.string().trim().min(10).max(20),
  packageId: z.string().trim().optional(),
  bkashTargetNumber: z.string().trim().max(24).optional(),
});

app.post('/api/payments/submit', requireAuth, (req: AuthedRequest, res) => {
  const parsed = submitPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'সঠিক বিকাশ ট্রানজেকশন আইডি এবং সেন্ডার নম্বর দিন।' });
    return;
  }
  const db = loadDb();
  const trxUpper = parsed.data.transactionId.toUpperCase();
  if (db.payments.some((p) => p.transactionId.toUpperCase() === trxUpper)) {
    res.status(409).json({ error: 'এই ট্রানজেকশন আইডি ইতিমধ্যেই জমা দেওয়া হয়েছে।' });
    return;
  }

  // Authoritative server-side package pricing lookup (never trust client amount)
  let selectedPackage = parsed.data.packageId
    ? db.servicePackages.find((p) => p.id === parsed.data.packageId && p.active)
    : db.servicePackages.find((p) => p.serviceType === 'vip' && p.active);

  if (parsed.data.packageId && !selectedPackage) {
    res.status(400).json({ error: 'নির্বাচিত প্যাকেজটি বর্তমানে উপলব্ধ নেই।' });
    return;
  }

  const serviceType: ServiceType = selectedPackage?.serviceType || 'vip';
  const amount = selectedPackage ? selectedPackage.priceBdt : db.settings.vipFee;
  const durationDays = selectedPackage ? selectedPackage.durationDays : db.settings.vipDurationDays;
  const packageName = selectedPackage ? selectedPackage.nameEn : 'VIP Membership';

  const validTargets = [db.settings.bkashNumber, db.settings.secondaryBkashNumber].filter(Boolean);
  const chosenTarget =
    parsed.data.bkashTargetNumber && validTargets.includes(parsed.data.bkashTargetNumber)
      ? parsed.data.bkashTargetNumber
      : db.settings.bkashNumber;

  const payment = {
    id: generateId(),
    receiptCode: nextCode(db, 'PAY'),
    userId: req.user!.id,
    userName: req.user!.fullName,
    userPhone: req.user!.phone,
    method: 'bKash' as const,
    bkashNumber: db.settings.bkashNumber,
    bkashTargetNumber: chosenTarget,
    amount,
    transactionId: trxUpper,
    senderNumber: normalizeBangladeshPhone(parsed.data.senderNumber),
    membershipPlan: selectedPackage?.nameEn || 'VIP',
    serviceType,
    packageId: selectedPackage?.id,
    packageName,
    durationDays,
    status: 'Pending' as const,
    createdAt: new Date().toISOString(),
  };
  db.payments.unshift(payment);
  pushNotification(
    db,
    req.user!.id,
    'পেমেন্ট তথ্য জমা হয়েছে',
    'Payment Submitted for Verification',
    `আপনার ${selectedPackage?.nameBn || 'ভিআইপি'} পেমেন্ট (TrxID: ${trxUpper}, ৳${amount}) যাচাইয়ের জন্য পাঠানো হয়েছে। যাচাই সম্পন্ন হলেই সেবা সক্রিয় হবে।`,
    `Your bKash payment (${trxUpper}, BDT ${amount}) for ${packageName} is pending manual verification.`,
    'payment'
  );
  const financeStaff = db.users.filter((u) => u.role === 'owner' || u.permissions.includes('payment_checking'));
  for (const s of financeStaff) {
    pushNotification(
      db,
      s.id,
      'নতুন বিকাশ পেমেন্ট যাচাই প্রয়োজন',
      'New bKash Payment Pending',
      `${payment.userName} · ${packageName} · BDT ${payment.amount} · TrxID: ${trxUpper}`,
      `${payment.userName} submitted BDT ${payment.amount} for ${packageName} (TrxID: ${trxUpper}).`,
      'payment'
    );
  }
  saveDb(db);
  res.status(201).json({ payment });
});

// ======================== SMART MATCHING (STRICTLY ANONYMIZED) ========================

app.get('/api/matching/suggestions', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  syncVipExpiry(db);
  const myBiodata = db.biodatas.find((b) => b.userId === req.user!.id);
  const targetGender: 'Female' | 'Male' =
    myBiodata?.gender === 'Male'
      ? 'Female'
      : myBiodata?.gender === 'Female'
      ? 'Male'
      : req.user!.gender === 'Male'
      ? 'Female'
      : 'Male';

  const now = Date.now();
  const candidates = db.biodatas
    .filter((b) => {
      if (b.userId === req.user!.id) return false;
      if (b.gender !== targetGender) return false;
      if (!['Approved', 'Suitable Match Found'].includes(b.status)) return false;
      const ownerUser = db.users.find((u) => u.id === b.userId);
      if (!ownerUser || ownerUser.status !== 'active') return false;
      return ownerUser.privacySettings.allowMatchSuggestions;
    })
    .map((b) => {
      const reasons: string[] = [];
      let score = 0;
      if (myBiodata) {
        if (b.age >= myBiodata.prefAgeMin && b.age <= myBiodata.prefAgeMax) {
          score += 3;
          reasons.push('Age preference match');
        }
        if (
          myBiodata.prefDistrict &&
          b.district.toLowerCase().includes(myBiodata.prefDistrict.toLowerCase())
        ) {
          score += 3;
          reasons.push(`District: ${b.district}`);
        }
        if (myBiodata.religion && b.religion.toLowerCase() === myBiodata.religion.toLowerCase()) {
          score += 2;
          reasons.push('Religion match');
        }
        if (
          myBiodata.prefEducation &&
          b.educationLevel.toLowerCase().includes(myBiodata.prefEducation.toLowerCase().split(' ')[0])
        ) {
          score += 2;
          reasons.push('Education fit');
        }
        if (
          myBiodata.prefProfession &&
          (b.profession || b.occupation).toLowerCase().includes(myBiodata.prefProfession.toLowerCase().split(' ')[0])
        ) {
          score += 2;
          reasons.push('Profession fit');
        }
      }
      const promoted = Boolean(b.promotedUntil && new Date(b.promotedUntil).getTime() > now);
      if (promoted) score += 1;

      // STRICT PRIVACY: ZERO name, phone, email, address, photo, or CV returned publicly!
      return {
        profileCode: b.profileCode,
        age: b.age,
        gender: b.gender,
        district: b.district,
        educationLevel: b.educationLevel,
        occupation: b.profession || b.occupation,
        maritalStatus: b.maritalStatus,
        religion: b.religion,
        height: b.height || undefined,
        promoted,
        matchReasons: reasons,
        _score: score,
      };
    })
    .sort((a, b) => (b.promoted ? 1 : 0) - (a.promoted ? 1 : 0) || b._score - a._score)
    .slice(0, 24)
    .map(({ _score, ...rest }) => rest);

  res.json({ suggestions: candidates, hasBiodata: Boolean(myBiodata) });
});

app.post('/api/matching/contact-request', requireAuth, (req: AuthedRequest, res) => {
  const profileCode = String(req.body?.targetProfileCode || '').trim().toUpperCase();
  const message = String(req.body?.message || '').trim().slice(0, 600);
  if (!profileCode) {
    res.status(400).json({ error: 'সঠিক প্রোফাইল কোড দিন।' });
    return;
  }
  const db = loadDb();
  const target = db.biodatas.find(
    (b) => b.profileCode.toUpperCase() === profileCode && ['Approved', 'Suitable Match Found'].includes(b.status)
  );
  if (!target || target.userId === req.user!.id) {
    res.status(404).json({ error: 'উপলব্ধ প্রোফাইল পাওয়া যায়নি।' });
    return;
  }
  const existing = db.contactRequests.find(
    (r) => r.requesterUserId === req.user!.id && r.targetBiodataId === target.id && r.status !== 'Declined'
  );
  if (existing) {
    res.status(409).json({ error: 'এই প্রোফাইলের জন্য ইতিমধ্যেই যোগাযোগের অনুরোধ পাঠানো হয়েছে।' });
    return;
  }
  const now = new Date().toISOString();
  const record = {
    id: generateId(),
    requesterUserId: req.user!.id,
    requesterName: req.user!.fullName,
    requesterPhone: req.user!.phone,
    targetProfileCode: target.profileCode,
    targetBiodataId: target.id,
    message,
    status: 'Pending' as const,
    ownerNotes: '',
    createdAt: now,
    updatedAt: now,
  };
  db.contactRequests.unshift(record);
  const staff = db.users.filter((u) => u.role === 'owner' || u.permissions.includes('matchmaking_assist'));
  for (const s of staff) {
    pushNotification(
      db,
      s.id,
      'নতুন পরিচিতি অনুরোধ',
      'New Contact Request',
      `${req.user!.fullName} প্রোফাইল ${target.profileCode}-এর সাথে যোগাযোগের অনুমতি চেয়েছেন।`,
      `${req.user!.fullName} requested introduction with ${target.profileCode}.`,
      'introduction'
    );
  }
  pushNotification(
    db,
    req.user!.id,
    'পরিচিতি অনুরোধ গৃহীত হয়েছে',
    'Contact Request Received',
    `প্রোফাইল ${target.profileCode}-এর সাথে যোগাযোগের অনুরোধ মালিকের অনুমোদনের জন্য পাঠানো হয়েছে। উভয় পক্ষের সম্মতি ছাড়া কোনো ব্যক্তিগত তথ্য শেয়ার করা হবে না।`,
    `Your request for ${target.profileCode} has been sent to the Owner for mutual consent review.`,
    'introduction'
  );
  saveDb(db);
  res.status(201).json({ request: record });
});

app.get('/api/matching/my-requests', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const list = db.contactRequests
    .filter((r) => r.requesterUserId === req.user!.id)
    .map((r) => ({
      id: r.id,
      targetProfileCode: r.targetProfileCode,
      message: r.message,
      status: r.status,
      ownerNotes: r.ownerNotes,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
  res.json({ requests: list });
});

// ======================== NOTIFICATIONS ========================

app.get('/api/notifications/me', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const list = db.notifications
    .filter((n) => n.userId === 'all' || n.userId === req.user!.id)
    .slice(0, 60)
    .map((n) => ({
      ...n,
      read: n.readBy.includes(req.user!.id),
    }));
  res.json({ notifications: list });
});

app.post('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const n = db.notifications.find((item) => item.id === req.params.id);
  if (n && !n.readBy.includes(req.user!.id)) {
    n.readBy.push(req.user!.id);
    saveDb(db);
  }
  res.json({ ok: true });
});

// ======================== USER SUPPORT TICKETS ========================

app.get('/api/support/me', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  res.json({ tickets: db.supportTickets.filter((t) => t.userId === req.user!.id) });
});

app.post('/api/support/tickets/:id/reply', requireAuth, (req: AuthedRequest, res) => {
  const text = String(req.body?.text || '').trim();
  if (!text) {
    res.status(400).json({ error: 'বার্তা লিখুন।' });
    return;
  }
  const db = loadDb();
  const ticket = db.supportTickets.find((t) => t.id === req.params.id);
  if (!ticket) {
    res.status(404).json({ error: 'টিকেট পাওয়া যায়নি।' });
    return;
  }
  const isStaff = isStaffRole(req.user!) && (req.user!.role === 'owner' || hasPermission(req.user!, 'customer_service'));
  if (ticket.userId !== req.user!.id && !isStaff) {
    res.status(403).json({ error: 'অনুমতি নেই।' });
    return;
  }
  ticket.replies.push({
    id: generateId(),
    senderId: req.user!.id,
    senderRole: req.user!.role,
    senderName: req.user!.fullName,
    text: text.slice(0, 2000),
    createdAt: new Date().toISOString(),
  });
  ticket.updatedAt = new Date().toISOString();
  if (isStaff && ticket.userId) {
    pushNotification(
      db,
      ticket.userId,
      'সাপোর্ট টিমে উত্তর এসেছে',
      'Support Reply Received',
      `বিষয় "${ticket.subject}": ${text.slice(0, 100)}`,
      `Reply on "${ticket.subject}": ${text.slice(0, 100)}`,
      'support'
    );
  }
  saveDb(db);
  res.json({ ticket });
});

// ======================== AI ASSISTANT ========================

app.post('/api/ai/chat', optionalAuth, async (req: AuthedRequest, res) => {
  const db = loadDb();
  if (!db.settings.aiEnabled) {
    res.status(503).json({ error: 'মালিক সাময়িকভাবে এআই সহকারী বন্ধ রেখেছেন।' });
    return;
  }
  const message = String(req.body?.message || '').trim().slice(0, 2000);
  const language = req.body?.language === 'en' ? 'en' : 'bn';
  const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
  const history = rawHistory
    .slice(-8)
    .filter((h: { role?: string; text?: string }) => (h.role === 'user' || h.role === 'assistant') && typeof h.text === 'string')
    .map((h: { role: 'user' | 'assistant'; text: string }) => ({ role: h.role, text: h.text.slice(0, 1000) }));

  if (!message) {
    res.status(400).json({ error: 'আপনার প্রশ্ন লিখুন।' });
    return;
  }

  const biodata = req.user ? db.biodatas.find((b) => b.userId === req.user!.id) : null;
  // Strictly anonymized, ONLY owner-approved profiles whose user allowed match suggestions
  const approvedSummaries = db.settings.aiAllowSuggestions
    ? db.biodatas
        .filter((b) => {
          if (b.status !== 'Approved' && b.status !== 'Suitable Match Found') return false;
          const ownerUser = db.users.find((u) => u.id === b.userId);
          return ownerUser ? ownerUser.privacySettings.allowMatchSuggestions : false;
        })
        .slice(0, 12)
        .map(buildAnonymizedSummary)
    : [];

  try {
    const result = await runSylhetiGotokAssistant({
      message,
      history,
      language,
      settings: db.settings,
      activePackages: db.servicePackages,
      userContext: req.user
        ? {
            fullName: req.user.fullName,
            role: req.user.role,
            vipStatus: req.user.vipStatus,
            biodataStatus: biodata?.status,
            gender: req.user.gender,
          }
        : null,
      approvedAnonymousSummaries: approvedSummaries,
    });
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'AI_ERROR';
    console.error('AI Assistant error:', msg);
    if (msg === 'GEMINI_API_KEY_NOT_CONFIGURED') {
      res.status(503).json({
        error:
          language === 'bn'
            ? 'এআই সেবা চালু করতে Settings > Secrets প্যানেলে GEMINI_API_KEY যুক্ত করুন।'
            : 'Please configure GEMINI_API_KEY in Settings > Secrets to enable the AI assistant.',
      });
      return;
    }
    res.status(502).json({
      error:
        language === 'bn'
          ? 'এআই সহকারী এই মুহূর্তে উত্তর দিতে পারছে না। কিছুক্ষণ পর আবার চেষ্টা করুন।'
          : 'The AI assistant is temporarily unavailable. Please try again shortly.',
    });
  }
});

app.post('/api/ai/draft-biodata', requireAuth, async (req: AuthedRequest, res) => {
  const db = loadDb();
  if (!db.settings.aiEnabled) {
    res.status(503).json({ error: 'এআই সহকারী সাময়িকভাবে বন্ধ।' });
    return;
  }
  const language = req.body?.language === 'en' ? 'en' : 'bn';
  try {
    const draft = await draftBiodataSummaryWithAi({
      language,
      details: {
        registrationType: String(req.body?.registrationType || 'bride'),
        age: Number(req.body?.age) || undefined,
        educationLevel: String(req.body?.educationLevel || '').slice(0, 120),
        profession: String(req.body?.profession || '').slice(0, 120),
        district: String(req.body?.district || 'Sylhet').slice(0, 80),
        familyBackground: String(req.body?.familyBackground || '').slice(0, 400),
        expectations: String(req.body?.expectations || '').slice(0, 400),
      },
    });
    res.json({ draft });
  } catch (err) {
    console.error('AI Draft error:', err);
    res.status(502).json({
      error: 'এআই খসড়া তৈরি করা যায়নি। GEMINI_API_KEY সেট করা আছে কি না পরীক্ষা করুন।',
    });
  }
});

app.post('/api/ai/draft-introduction', requireAuth, async (req: AuthedRequest, res) => {
  const db = loadDb();
  if (!db.settings.aiEnabled) {
    res.status(503).json({ error: 'এআই সহকারী সাময়িকভাবে বন্ধ।' });
    return;
  }
  const language = req.body?.language === 'en' ? 'en' : 'bn';
  const context = String(req.body?.context || '').trim().slice(0, 600);
  if (!context) {
    res.status(400).json({ error: 'সংক্ষিপ্ত প্রসঙ্গ লিখুন।' });
    return;
  }
  try {
    const message = await draftFamilyIntroductionWithAi({ language, context });
    res.json({ message });
  } catch (err) {
    console.error('AI Intro draft error:', err);
    res.status(502).json({
      error: 'পরিচিতি বার্তা তৈরি করা যায়নি। GEMINI_API_KEY সেট করা আছে কি না পরীক্ষা করুন।',
    });
  }
});

// ======================== ADMIN / RBAC / BUSINESS MANAGEMENT ========================

app.get('/api/admin/overview', requireAuth, requireStaff, (req: AuthedRequest, res) => {
  const db = loadDb();
  syncVipExpiry(db);
  const canFinance = req.user!.role === 'owner' || hasPermission(req.user!, 'payment_checking');
  const todayStr = new Date().toISOString().slice(0, 10);
  const monthStr = new Date().toISOString().slice(0, 7);

  const totalBrides = db.biodatas.filter((b) => b.gender === 'Female').length;
  const totalGrooms = db.biodatas.filter((b) => b.gender === 'Male').length;
  const pendingBiodatas = db.biodatas.filter((b) => b.status === 'Pending' || b.status === 'Under Review').length;
  const approvedBiodatas = db.biodatas.filter((b) => b.status === 'Approved').length;
  const rejectedBiodatas = db.biodatas.filter((b) => b.status === 'Rejected').length;
  const completedMatches = db.biodatas.filter((b) => b.status === 'Completed').length;
  const totalVip = db.users.filter((u) => u.role === 'user' && u.vipStatus === 'active').length;
  const expiredVip = db.users.filter((u) => u.role === 'user' && u.vipStatus === 'expired').length;
  const totalVipEver = db.users.filter((u) => u.role === 'user' && u.vipStatus !== 'free').length;
  const todayRegistrations = db.users.filter((u) => u.role === 'user' && u.createdAt.startsWith(todayStr)).length;
  const openComplaints = db.supportTickets.filter((t) => t.status !== 'Resolved').length;

  const approvedPayments = db.payments.filter((p) => p.status === 'Approved');
  const monthlyRevenue = approvedPayments
    .filter((p) => p.createdAt.startsWith(monthStr))
    .reduce((sum, p) => sum + p.amount, 0);
  const totalRevenue = approvedPayments.reduce((sum, p) => sum + p.amount, 0);
  const pendingPayments = db.payments.filter((p) => p.status === 'Pending').length;
  const revenueByService: Record<string, number> = {
    vip: 0,
    promotion: 0,
    matching_assist: 0,
    featured_service: 0,
  };
  for (const p of approvedPayments) {
    const key = p.serviceType || 'vip';
    revenueByService[key] = (revenueByService[key] || 0) + p.amount;
  }

  const employeeStats = db.users
    .filter((u) => u.role === 'manager' || u.role === 'employee' || u.role === 'support')
    .map((u) => ({
      id: u.id,
      fullName: u.fullName,
      role: u.role,
      status: u.status,
      actionsCount: db.auditLogs.filter((l) => l.actorId === u.id).length,
      tasksCompleted: db.employeeTasks.filter((t) => t.assignedTo === u.id && t.status === 'Completed').length,
      tasksPending: db.employeeTasks.filter((t) => t.assignedTo === u.id && t.status !== 'Completed').length,
    }));

  // 7-day registration trend
  const dailyTrend: { date: string; count: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dailyTrend.push({
      date: key.slice(5),
      count: db.users.filter((u) => u.role === 'user' && u.createdAt.startsWith(key)).length,
    });
  }

  res.json({
    metrics: {
      totalUsers: db.users.filter((u) => u.role === 'user').length,
      totalBiodatas: db.biodatas.length,
      todayRegistrations,
      totalBrides,
      totalGrooms,
      pendingBiodatas,
      approvedBiodatas,
      rejectedBiodatas,
      completedMatches,
      totalVip,
      activeVip: totalVip,
      expiredVip,
      totalVipEver,
      openComplaints,
      pendingContactRequests: db.contactRequests.filter((c) => c.status === 'Pending').length,
      activeMatches: db.matchLinks.filter((m) => m.stage !== 'Closed' && m.stage !== 'Completed').length,
      ...(canFinance
        ? {
            totalPayments: db.payments.length,
            pendingPayments,
            monthlyRevenue,
            totalRevenue,
            revenueByService,
          }
        : {}),
    },
    dailyTrend,
    staffPerformance: req.user!.role === 'owner' || hasPermission(req.user!, 'view_reports') ? employeeStats : [],
  });
});

app.get(
  '/api/admin/biodatas',
  requireAuth,
  requireAnyPermission(['biodata_review', 'biodata_entry', 'matchmaking_assist', 'photo_verification', 'cv_verification']),
  (req: AuthedRequest, res) => {
    const db = loadDb();
    const q = String(req.query.q || '').trim().toLowerCase();
    const gender = String(req.query.gender || '');
    const status = String(req.query.status || '');
    const district = String(req.query.district || '').trim().toLowerCase();
    const minAge = Number(req.query.minAge) || 0;
    const maxAge = Number(req.query.maxAge) || 0;

    const list = db.biodatas
      .filter((b) => {
        if (gender && b.gender !== gender) return false;
        if (status && b.status !== status) return false;
        if (district && !b.district.toLowerCase().includes(district)) return false;
        if (minAge && b.age < minAge) return false;
        if (maxAge && b.age > maxAge) return false;
        if (q) {
          const hay = `${b.profileCode} ${b.fullName} ${b.phone} ${b.district} ${b.educationLevel} ${b.occupation} ${b.profession}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((b) => {
        const ownerUser = db.users.find((u) => u.id === b.userId);
        const docs = db.documents.filter((d) => d.userId === b.userId);
        return {
          ...b,
          vipStatus: ownerUser?.vipStatus || 'free',
          documentsCount: docs.length,
          documents: docs,
        };
      });

    res.json({ biodatas: list });
  }
);

app.patch(
  '/api/admin/biodatas/:id',
  requireAuth,
  requireAnyPermission(['biodata_review', 'matchmaking_assist']),
  (req: AuthedRequest, res) => {
    const db = loadDb();
    const biodata = db.biodatas.find((b) => b.id === req.params.id);
    if (!biodata) {
      res.status(404).json({ error: 'বায়োডাটা পাওয়া যায়নি।' });
      return;
    }
    const validStatuses: BiodataStatus[] = [
      'Pending',
      'Under Review',
      'Approved',
      'Suitable Match Found',
      'Family Introduction',
      'Completed',
      'Rejected',
    ];
    const prevStatus = biodata.status;
    if (req.body?.status && validStatuses.includes(req.body.status)) {
      biodata.status = req.body.status;
    }
    if (typeof req.body?.matchmakingNotes === 'string') {
      biodata.matchmakingNotes = req.body.matchmakingNotes.slice(0, 2000);
    }
    if (typeof req.body?.assignedTo === 'string') {
      biodata.assignedTo = req.body.assignedTo;
    }
    if (req.user!.role === 'owner' && typeof req.body?.promotedDays === 'number') {
      const days = Math.max(0, Math.min(365, Math.floor(req.body.promotedDays)));
      biodata.promotedUntil = days > 0 ? new Date(Date.now() + days * 86400000).toISOString() : undefined;
    }
    biodata.updatedAt = new Date().toISOString();

    if (prevStatus !== biodata.status) {
      pushNotification(
        db,
        biodata.userId,
        `বায়োডাটার অবস্থা: ${biodata.status}`,
        `Biodata Status Updated: ${biodata.status}`,
        `আপনার বায়োডাটা (${biodata.profileCode}) এর নতুন অবস্থা "${biodata.status}"।`,
        `Your biodata (${biodata.profileCode}) status changed from ${prevStatus} to ${biodata.status}.`,
        'status'
      );
    }
    logAudit(
      db,
      req.user!,
      'BIODATA_UPDATED',
      'biodata',
      biodata.id,
      `${biodata.profileCode}: ${prevStatus} -> ${biodata.status}`,
      getClientIp(req)
    );
    saveDb(db);
    res.json({ biodata });
  }
);

app.delete('/api/admin/biodatas/:id', requireAuth, requireOwner, (req: AuthedRequest, res) => {
  const db = loadDb();
  const idx = db.biodatas.findIndex((b) => b.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'বায়োডাটা পাওয়া যায়নি।' });
    return;
  }
  const [removed] = db.biodatas.splice(idx, 1);
  db.matchLinks = db.matchLinks.filter((m) => m.brideBiodataId !== removed.id && m.groomBiodataId !== removed.id);
  db.contactRequests = db.contactRequests.filter((c) => c.targetBiodataId !== removed.id);
  logAudit(db, req.user!, 'BIODATA_REMOVED', 'biodata', removed.id, `Owner removed ${removed.profileCode}`, getClientIp(req));
  saveDb(db);
  res.json({ ok: true });
});

app.patch(
  '/api/admin/documents/:id/verify',
  requireAuth,
  requireAnyPermission(['photo_verification', 'cv_verification', 'biodata_review']),
  (req: AuthedRequest, res) => {
    const db = loadDb();
    const doc = db.documents.find((d) => d.id === req.params.id);
    if (!doc) {
      res.status(404).json({ error: 'ডকুমেন্ট পাওয়া যায়নি।' });
      return;
    }
    doc.verified = Boolean(req.body?.verified);
    doc.verifiedBy = req.user!.id;
    doc.verifiedAt = new Date().toISOString();
    logAudit(
      db,
      req.user!,
      doc.verified ? 'DOCUMENT_VERIFIED' : 'DOCUMENT_UNVERIFIED',
      'document',
      doc.id,
      `${doc.category}: ${doc.originalName}`,
      getClientIp(req)
    );
    saveDb(db);
    res.json({ document: doc });
  }
);

// Matchmaking links & family consent management
app.get(
  '/api/admin/matches',
  requireAuth,
  requireAnyPermission(['matchmaking_assist', 'biodata_review']),
  (_req, res) => {
    const db = loadDb();
    const enriched = db.matchLinks.map((m) => ({
      ...m,
      bride: db.biodatas.find((b) => b.id === m.brideBiodataId) || null,
      groom: db.biodatas.find((b) => b.id === m.groomBiodataId) || null,
    }));
    res.json({ matches: enriched });
  }
);

app.post(
  '/api/admin/matches',
  requireAuth,
  requireAnyPermission(['matchmaking_assist']),
  (req: AuthedRequest, res) => {
    const brideBiodataId = String(req.body?.brideBiodataId || '');
    const groomBiodataId = String(req.body?.groomBiodataId || '');
    const notes = String(req.body?.notes || '').slice(0, 1000);
    const db = loadDb();
    const bride = db.biodatas.find((b) => b.id === brideBiodataId);
    const groom = db.biodatas.find((b) => b.id === groomBiodataId);
    if (!bride || !groom) {
      res.status(400).json({ error: 'পাত্রী এবং পাত্র উভয়ের বৈধ বায়োডাটা নির্বাচন করুন।' });
      return;
    }
    const now = new Date().toISOString();
    const link = {
      id: generateId(),
      brideBiodataId,
      groomBiodataId,
      createdBy: req.user!.id,
      stage: 'Suggested' as const,
      brideConsent: false,
      groomConsent: false,
      sharedPhoneConsent: false,
      notes,
      createdAt: now,
      updatedAt: now,
    };
    db.matchLinks.unshift(link);
    logAudit(
      db,
      req.user!,
      'MATCH_CREATED',
      'match',
      link.id,
      `Matched ${bride.profileCode} & ${groom.profileCode}`,
      getClientIp(req)
    );
    saveDb(db);
    res.status(201).json({ match: link });
  }
);

app.patch(
  '/api/admin/matches/:id',
  requireAuth,
  requireAnyPermission(['matchmaking_assist']),
  (req: AuthedRequest, res) => {
    const db = loadDb();
    const match = db.matchLinks.find((m) => m.id === req.params.id);
    if (!match) {
      res.status(404).json({ error: 'ম্যাচ রেকর্ড পাওয়া যায়নি।' });
      return;
    }
    const validStages = [
      'Suggested',
      'Family Contacted',
      'Bride Consent',
      'Groom Consent',
      'Introduction Arranged',
      'Completed',
      'Closed',
    ];
    if (req.body?.stage && validStages.includes(req.body.stage)) {
      match.stage = req.body.stage;
    }
    if (typeof req.body?.brideConsent === 'boolean') match.brideConsent = req.body.brideConsent;
    if (typeof req.body?.groomConsent === 'boolean') match.groomConsent = req.body.groomConsent;
    if (typeof req.body?.sharedPhoneConsent === 'boolean') {
      // Only allow sharing phone numbers if BOTH sides consented
      if (req.body.sharedPhoneConsent && (!match.brideConsent || !match.groomConsent)) {
        res.status(400).json({ error: 'ফোন নম্বর শেয়ার করার আগে পাত্র ও পাত্রী উভয়ের সম্মতি আবশ্যক।' });
        return;
      }
      match.sharedPhoneConsent = req.body.sharedPhoneConsent;
    }
    if (typeof req.body?.notes === 'string') match.notes = req.body.notes.slice(0, 1000);
    match.updatedAt = new Date().toISOString();

    if (match.stage === 'Introduction Arranged') {
      const bride = db.biodatas.find((b) => b.id === match.brideBiodataId);
      const groom = db.biodatas.find((b) => b.id === match.groomBiodataId);
      if (bride) {
        pushNotification(
          db,
          bride.userId,
          'পারিবারিক পরিচিতির ব্যবস্থা হয়েছে',
          'Family Introduction Arranged',
          'আপনার জন্য একটি উপযুক্ত প্রস্তাব নিয়ে পারিবারিক পরিচিতির ব্যবস্থা করা হয়েছে। মালিকের সাথে যোগাযোগ করুন।',
          'A family introduction has been arranged by the Owner Ghotok.',
          'introduction'
        );
      }
      if (groom) {
        pushNotification(
          db,
          groom.userId,
          'পারিবারিক পরিচিতির ব্যবস্থা হয়েছে',
          'Family Introduction Arranged',
          'আপনার জন্য একটি উপযুক্ত প্রস্তাব নিয়ে পারিবারিক পরিচিতির ব্যবস্থা করা হয়েছে। মালিকের সাথে যোগাযোগ করুন।',
          'A family introduction has been arranged by the Owner Ghotok.',
          'introduction'
        );
      }
    }
    logAudit(db, req.user!, 'MATCH_UPDATED', 'match', match.id, `Stage: ${match.stage}`, getClientIp(req));
    saveDb(db);
    res.json({ match });
  }
);

// Payments Admin
app.get('/api/admin/payments', requireAuth, requireAnyPermission(['payment_checking']), (_req, res) => {
  const db = loadDb();
  res.json({ payments: db.payments });
});

app.patch('/api/admin/payments/:id', requireAuth, requireAnyPermission(['payment_checking']), (req: AuthedRequest, res) => {
  const db = loadDb();
  const payment = db.payments.find((p) => p.id === req.params.id);
  if (!payment) {
    res.status(404).json({ error: 'পেমেন্ট পাওয়া যায়নি।' });
    return;
  }
  const decision = req.body?.status;
  if (decision !== 'Approved' && decision !== 'Rejected') {
    res.status(400).json({ error: 'অবৈধ সিদ্ধান্ত।' });
    return;
  }
  payment.status = decision;
  payment.reviewedBy = req.user!.id;
  payment.reviewedAt = new Date().toISOString();
  payment.rejectionReason = decision === 'Rejected' ? String(req.body?.rejectionReason || '').slice(0, 400) : '';

  const user = db.users.find((u) => u.id === payment.userId);
  if (user && decision === 'Approved') {
    const durationDays = payment.durationDays || db.settings.vipDurationDays;
    const serviceType = payment.serviceType || 'vip';
    const now = Date.now();
    if (serviceType === 'promotion') {
      const biodata = db.biodatas.find((b) => b.userId === user.id);
      if (biodata) {
        const baseTime =
          biodata.promotedUntil && new Date(biodata.promotedUntil).getTime() > now
            ? new Date(biodata.promotedUntil).getTime()
            : now;
        biodata.promotedUntil = new Date(baseTime + durationDays * 86400000).toISOString();
        biodata.updatedAt = new Date().toISOString();
      }
      pushNotification(
        db,
        user.id,
        'প্রোফাইল প্রমোশন সক্রিয় হয়েছে',
        'Promoted Listing Activated',
        `আপনার পেমেন্ট (${payment.transactionId}) যাচাই হয়েছে। আগামী ${durationDays} দিনের জন্য আপনার প্রোফাইল "Sponsored / Promoted" হিসেবে অগ্রাধিকার পাবে।`,
        `Your bKash payment (${payment.transactionId}) is verified. Your profile promotion is active for ${durationDays} days.`,
        'vip'
      );
    } else if (serviceType === 'matching_assist' || serviceType === 'featured_service') {
      pushNotification(
        db,
        user.id,
        'বিশেষ সেবা সক্রিয় হয়েছে',
        `${payment.packageName || 'Featured Service'} Activated`,
        `আপনার বিকাশ পেমেন্ট (${payment.transactionId}) যাচাই হয়েছে। আমাদের ঘটক টিম শীঘ্রই ব্যক্তিগতভাবে যোগাযোগ করবে।`,
        `Your payment (${payment.transactionId}) for ${payment.packageName || 'Featured Service'} is verified. Our matchmaking team will assist you directly.`,
        'vip'
      );
    } else {
      const baseTime =
        user.vipStatus === 'active' && user.vipExpiresAt && new Date(user.vipExpiresAt).getTime() > now
          ? new Date(user.vipExpiresAt).getTime()
          : now;
      user.vipStatus = 'active';
      user.vipActivatedAt = new Date().toISOString();
      user.vipExpiresAt = new Date(baseTime + durationDays * 86400000).toISOString();
      pushNotification(
        db,
        user.id,
        'পেমেন্ট অনুমোদিত — ভিআইপি সক্রিয় হয়েছে',
        'Payment Approved — VIP Active',
        `আপনার বিকাশ পেমেন্ট (${payment.transactionId}) যাচাই হয়েছে। আগামী ${durationDays} দিনের জন্য আপনার ভিআইপি সদস্যপদ সক্রিয়।`,
        `Your bKash payment (${payment.transactionId}) is verified. VIP membership is now active for ${durationDays} days.`,
        'vip'
      );
    }
  } else if (user && decision === 'Rejected') {
    pushNotification(
      db,
      user.id,
      'পেমেন্ট যাচাই ব্যর্থ হয়েছে',
      'Payment Verification Rejected',
      `আপনার বিকাশ TrxID (${payment.transactionId}) যাচাই করা যায়নি। কারণ: ${payment.rejectionReason || 'তথ্য মেলেনি'}`,
      `Your bKash payment (${payment.transactionId}) was rejected. Reason: ${payment.rejectionReason || 'Mismatch'}`,
      'payment'
    );
  }
  logAudit(
    db,
    req.user!,
    `PAYMENT_${decision.toUpperCase()}`,
    'payment',
    payment.id,
    `${payment.receiptCode} · ${payment.serviceType || 'vip'} · BDT ${payment.amount} · TrxID ${payment.transactionId}`,
    getClientIp(req)
  );
  saveDb(db);
  res.json({ payment });
});

// Users management
app.get('/api/admin/users', requireAuth, requireAnyPermission(['biodata_review', 'vip_support', 'user_assistance']), (req: AuthedRequest, res) => {
  const db = loadDb();
  const isOwner = req.user!.role === 'owner';
  const users = db.users
    .filter((u) => (isOwner ? true : u.role === 'user'))
    .map((u) => ({
      ...sanitizeUser(u),
      hasBiodata: db.biodatas.some((b) => b.userId === u.id),
      biodataStatus: db.biodatas.find((b) => b.userId === u.id)?.status || null,
    }));
  res.json({ users });
});

app.patch('/api/admin/users/:id/vip', requireAuth, requireOwner, (req: AuthedRequest, res) => {
  const db = loadDb();
  const user = db.users.find((u) => u.id === req.params.id);
  if (!user) {
    res.status(404).json({ error: 'ব্যবহারকারী পাওয়া যায়নি।' });
    return;
  }
  const vipStatus = req.body?.vipStatus;
  if (!['free', 'active', 'expired', 'suspended'].includes(vipStatus)) {
    res.status(400).json({ error: 'অবৈধ ভিআইপি অবস্থা।' });
    return;
  }
  user.vipStatus = vipStatus;
  if (vipStatus === 'active') {
    const days = Number(req.body?.days) || db.settings.vipDurationDays;
    user.vipActivatedAt = new Date().toISOString();
    user.vipExpiresAt = new Date(Date.now() + days * 86400000).toISOString();
    pushNotification(
      db,
      user.id,
      'ভিআইপি সদস্যপদ সক্রিয় করা হয়েছে',
      'VIP Membership Activated',
      `মালিক আপনার ভিআইপি সদস্যপদ ${days} দিনের জন্য সক্রিয় করেছেন।`,
      `Owner activated your VIP membership for ${days} days.`,
      'vip'
    );
  }
  user.updatedAt = new Date().toISOString();
  logAudit(db, req.user!, 'VIP_UPDATED', 'user', user.id, `Set VIP to ${vipStatus}`, getClientIp(req));
  saveDb(db);
  res.json({ user: sanitizeUser(user) });
});

app.patch('/api/admin/users/:id/status', requireAuth, requireOwner, (req: AuthedRequest, res) => {
  const db = loadDb();
  const user = db.users.find((u) => u.id === req.params.id);
  if (!user || user.role === 'owner') {
    res.status(400).json({ error: 'মালিক অ্যাকাউন্ট পরিবর্তন করা যাবে না।' });
    return;
  }
  const status = req.body?.status;
  if (status !== 'active' && status !== 'suspended') {
    res.status(400).json({ error: 'অবৈধ অবস্থা।' });
    return;
  }
  user.status = status;
  if (status === 'suspended') {
    for (const s of db.sessions) {
      if (s.userId === user.id) s.revoked = true;
    }
  }
  logAudit(db, req.user!, 'USER_STATUS_CHANGED', 'user', user.id, `Set status to ${status}`, getClientIp(req));
  saveDb(db);
  res.json({ user: sanitizeUser(user) });
});

app.delete('/api/admin/users/:id', requireAuth, requireOwner, (req: AuthedRequest, res) => {
  const db = loadDb();
  const idx = db.users.findIndex((u) => u.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  const user = db.users[idx];
  if (user.role === 'owner') {
    res.status(400).json({ error: 'মূল মালিক অ্যাকাউন্ট মুছে ফেলা যাবে না।' });
    return;
  }
  db.users.splice(idx, 1);
  // Delete documents & files
  const userDocs = db.documents.filter((d) => d.userId === user.id);
  for (const d of userDocs) {
    const p = resolveSafeUploadPath(d.storedName);
    if (p && fs.existsSync(p)) fs.unlinkSync(p);
  }
  db.documents = db.documents.filter((d) => d.userId !== user.id);
  const removedBioIds = new Set(db.biodatas.filter((b) => b.userId === user.id).map((b) => b.id));
  db.biodatas = db.biodatas.filter((b) => b.userId !== user.id);
  db.matchLinks = db.matchLinks.filter((m) => !removedBioIds.has(m.brideBiodataId) && !removedBioIds.has(m.groomBiodataId));
  db.sessions = db.sessions.filter((s) => s.userId !== user.id);
  logAudit(db, req.user!, 'USER_DELETED', 'user', user.id, `Deleted ${user.fullName} (${user.role})`, getClientIp(req));
  saveDb(db);
  res.json({ ok: true });
});

// ======================== STAFF & ROLE-BASED PERMISSIONS (OWNER ONLY) ========================

app.get('/api/admin/staff', requireAuth, requireOwner, (_req, res) => {
  const db = loadDb();
  const staff = db.users
    .filter((u) => u.role === 'manager' || u.role === 'employee' || u.role === 'support')
    .map((u) => ({
      ...sanitizeUser(u),
      actionsCount: db.auditLogs.filter((l) => l.actorId === u.id).length,
    }));
  res.json({ staff });
});

const createStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(8).max(24),
  password: z.string().min(8).max(128),
  role: z.enum(['manager', 'employee', 'support']),
  permissions: z.array(z.enum(ALL_PERMISSIONS)).default([]),
});

app.post('/api/admin/staff', requireAuth, requireOwner, (req: AuthedRequest, res) => {
  const parsed = createStaffSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'সঠিক নাম, ইমেইল, ফোন, পাসওয়ার্ড ও ভূমিকা দিন।' });
    return;
  }
  const db = loadDb();
  const emailLower = parsed.data.email.toLowerCase();
  const phoneNorm = normalizeBangladeshPhone(parsed.data.phone);
  if (db.users.some((u) => u.email.toLowerCase() === emailLower || u.phone === phoneNorm)) {
    res.status(409).json({ error: 'এই ইমেইল বা ফোন নম্বর ইতিমধ্যেই ব্যবহৃত।' });
    return;
  }
  const { salt, hash } = hashPassword(parsed.data.password);
  const now = new Date().toISOString();
  // Ensure support role never automatically gets financial/admin permissions
  const filteredPermissions =
    parsed.data.role === 'support'
      ? parsed.data.permissions.filter((p) => p === 'customer_service' || p === 'user_assistance')
      : parsed.data.permissions;

  const member: UserRecord = {
    id: generateId(),
    role: parsed.data.role,
    fullName: parsed.data.fullName,
    email: emailLower,
    phone: phoneNorm,
    passwordHash: hash,
    passwordSalt: salt,
    permissions: filteredPermissions,
    status: 'active',
    mfaEnabled: false,
    trustedDeviceKeys: [],
    vipStatus: 'free',
    createdBy: req.user!.id,
    privacySettings: { hidePhoto: true, hidePhone: true, allowMatchSuggestions: false },
    createdAt: now,
    updatedAt: now,
  };
  db.users.unshift(member);
  logAudit(
    db,
    req.user!,
    'STAFF_CREATED',
    'user',
    member.id,
    `Created ${member.role}: ${member.fullName} [${member.permissions.join(', ')}]`,
    getClientIp(req)
  );
  saveDb(db);
  res.status(201).json({ member: sanitizeUser(member) });
});

app.patch('/api/admin/staff/:id', requireAuth, requireOwner, (req: AuthedRequest, res) => {
  const db = loadDb();
  const member = db.users.find((u) => u.id === req.params.id && u.role !== 'owner' && u.role !== 'user');
  if (!member) {
    res.status(404).json({ error: 'কর্মী বা ম্যানেজার পাওয়া যায়নি।' });
    return;
  }
  if (req.body?.role && ['manager', 'employee', 'support'].includes(req.body.role)) {
    member.role = req.body.role as UserRole;
  }
  if (Array.isArray(req.body?.permissions)) {
    const validPerms = req.body.permissions.filter((p: string) =>
      (ALL_PERMISSIONS as readonly string[]).includes(p)
    ) as Permission[];
    member.permissions =
      member.role === 'support'
        ? validPerms.filter((p) => p === 'customer_service' || p === 'user_assistance')
        : validPerms;
  }
  if (req.body?.status === 'active' || req.body?.status === 'suspended') {
    member.status = req.body.status;
    if (member.status === 'suspended') {
      for (const s of db.sessions) {
        if (s.userId === member.id) s.revoked = true;
      }
    }
  }
  member.updatedAt = new Date().toISOString();
  logAudit(
    db,
    req.user!,
    'STAFF_UPDATED',
    'user',
    member.id,
    `Updated ${member.fullName}: role=${member.role}, status=${member.status}, perms=${member.permissions.join(',')}`,
    getClientIp(req)
  );
  saveDb(db);
  res.json({ member: sanitizeUser(member) });
});

app.delete('/api/admin/staff/:id', requireAuth, requireOwner, (req: AuthedRequest, res) => {
  const db = loadDb();
  const idx = db.users.findIndex((u) => u.id === req.params.id && u.role !== 'owner' && u.role !== 'user');
  if (idx === -1) {
    res.status(404).json({ error: 'কর্মী পাওয়া যায়নি।' });
    return;
  }
  const [removed] = db.users.splice(idx, 1);
  db.sessions = db.sessions.filter((s) => s.userId !== removed.id);
  logAudit(db, req.user!, 'STAFF_REMOVED', 'user', removed.id, `Removed ${removed.role}: ${removed.fullName}`, getClientIp(req));
  saveDb(db);
  res.json({ ok: true });
});

// Employee Tasks
app.get('/api/admin/tasks', requireAuth, requireStaff, (req: AuthedRequest, res) => {
  const db = loadDb();
  const isManagerOrOwner = req.user!.role === 'owner' || hasPermission(req.user!, 'manage_tasks');
  const tasks = db.employeeTasks.filter((t) => isManagerOrOwner || t.assignedTo === req.user!.id);
  res.json({ tasks });
});

app.post('/api/admin/tasks', requireAuth, requireAnyPermission(['manage_tasks']), (req: AuthedRequest, res) => {
  const title = String(req.body?.title || '').trim();
  const description = String(req.body?.description || '').trim();
  const assignedTo = String(req.body?.assignedTo || '').trim();
  if (!title || !assignedTo) {
    res.status(400).json({ error: 'দায়িত্বের শিরোনাম ও কর্মী নির্বাচন করুন।' });
    return;
  }
  const db = loadDb();
  const now = new Date().toISOString();
  const task = {
    id: generateId(),
    title: title.slice(0, 160),
    description: description.slice(0, 1000),
    assignedTo,
    assignedBy: req.user!.id,
    status: 'Pending' as const,
    createdAt: now,
    updatedAt: now,
  };
  db.employeeTasks.unshift(task);
  pushNotification(db, assignedTo, 'নতুন কাজের দায়িত্ব', 'New Task Assigned', task.title, task.title, 'announcement');
  saveDb(db);
  res.status(201).json({ task });
});

app.patch('/api/admin/tasks/:id', requireAuth, requireStaff, (req: AuthedRequest, res) => {
  const db = loadDb();
  const task = db.employeeTasks.find((t) => t.id === req.params.id);
  if (!task) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }
  if (task.assignedTo !== req.user!.id && req.user!.role !== 'owner' && !hasPermission(req.user!, 'manage_tasks')) {
    res.status(403).json({ error: 'অনুমতি নেই।' });
    return;
  }
  if (['Pending', 'In Progress', 'Completed'].includes(req.body?.status)) {
    task.status = req.body.status;
    task.updatedAt = new Date().toISOString();
    saveDb(db);
  }
  res.json({ task });
});

// Support Tickets & Match Requests
app.get('/api/admin/support', requireAuth, requireAnyPermission(['customer_service', 'user_assistance']), (_req, res) => {
  const db = loadDb();
  res.json({ tickets: db.supportTickets });
});

app.patch('/api/admin/support/:id', requireAuth, requireAnyPermission(['customer_service', 'user_assistance']), (req: AuthedRequest, res) => {
  const db = loadDb();
  const ticket = db.supportTickets.find((t) => t.id === req.params.id);
  if (!ticket) {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  if (['Open', 'In Progress', 'Resolved'].includes(req.body?.status)) {
    ticket.status = req.body.status;
  }
  ticket.assignedTo = req.user!.id;
  ticket.updatedAt = new Date().toISOString();
  saveDb(db);
  res.json({ ticket });
});

app.get('/api/admin/match-requests', requireAuth, requireAnyPermission(['matchmaking_assist', 'customer_service']), (_req, res) => {
  const db = loadDb();
  res.json({ requests: db.matchRequests });
});

app.patch('/api/admin/match-requests/:id', requireAuth, requireAnyPermission(['matchmaking_assist', 'customer_service']), (req: AuthedRequest, res) => {
  const db = loadDb();
  const item = db.matchRequests.find((r) => r.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  if (['New', 'Reviewed', 'Contacted'].includes(req.body?.status)) {
    item.status = req.body.status;
    saveDb(db);
  }
  res.json({ request: item });
});

// Announcements / Notifications
app.post('/api/admin/notifications', requireAuth, requireAnyPermission(['notification_management']), (req: AuthedRequest, res) => {
  const userId = String(req.body?.userId || 'all');
  const titleBn = String(req.body?.titleBn || req.body?.title || '').trim();
  const titleEn = String(req.body?.titleEn || req.body?.title || '').trim();
  const messageBn = String(req.body?.messageBn || req.body?.message || '').trim();
  const messageEn = String(req.body?.messageEn || req.body?.message || '').trim();
  if (!titleBn || !messageBn) {
    res.status(400).json({ error: 'শিরোনাম ও বার্তা লিখুন।' });
    return;
  }
  const db = loadDb();
  pushNotification(db, userId, titleBn.slice(0, 140), titleEn.slice(0, 140), messageBn.slice(0, 1000), messageEn.slice(0, 1000), 'announcement');
  logAudit(db, req.user!, 'NOTIFICATION_SENT', 'notification', userId, titleEn, getClientIp(req));
  saveDb(db);
  res.status(201).json({ ok: true });
});

// Audit Logs (Owner only)
app.get('/api/admin/audit-logs', requireAuth, requireOwner, (_req, res) => {
  const db = loadDb();
  res.json({ logs: db.auditLogs.slice(0, 250) });
});

// ======================== MONETIZATION PACKAGES, ADS & CONTACT REQUESTS ========================

app.get('/api/admin/packages', requireAuth, requireOwner, (_req, res) => {
  const db = loadDb();
  res.json({ packages: db.servicePackages });
});

app.post('/api/admin/packages', requireAuth, requireOwner, (req: AuthedRequest, res) => {
  const b = req.body || {};
  const serviceType: ServiceType = ['vip', 'promotion', 'matching_assist', 'featured_service'].includes(b.serviceType)
    ? b.serviceType
    : 'featured_service';
  const nameBn = String(b.nameBn || '').trim().slice(0, 100);
  const nameEn = String(b.nameEn || '').trim().slice(0, 100);
  const priceBdt = Number(b.priceBdt);
  const durationDays = Number(b.durationDays);
  if (!nameBn || !nameEn || !Number.isFinite(priceBdt) || priceBdt < 0 || !Number.isFinite(durationDays) || durationDays < 1) {
    res.status(400).json({ error: 'প্যাকেজের নাম, সঠিক মূল্য ও মেয়াদ (দিন) দিন।' });
    return;
  }
  const now = new Date().toISOString();
  const pkg: ServicePackageRecord = {
    id: generateId(),
    serviceType,
    nameBn,
    nameEn,
    descriptionBn: String(b.descriptionBn || '').trim().slice(0, 500),
    descriptionEn: String(b.descriptionEn || '').trim().slice(0, 500),
    priceBdt: Math.round(priceBdt),
    durationDays: Math.round(durationDays),
    featuresBn: Array.isArray(b.featuresBn) ? b.featuresBn.map((f: unknown) => String(f).trim()).filter(Boolean).slice(0, 8) : [],
    featuresEn: Array.isArray(b.featuresEn) ? b.featuresEn.map((f: unknown) => String(f).trim()).filter(Boolean).slice(0, 8) : [],
    active: b.active !== false,
    createdAt: now,
    updatedAt: now,
  };
  const db = loadDb();
  db.servicePackages.push(pkg);
  logAudit(db, req.user!, 'PACKAGE_CREATED', 'package', pkg.id, `${pkg.nameEn} BDT ${pkg.priceBdt}/${pkg.durationDays}d`, getClientIp(req));
  saveDb(db);
  res.status(201).json({ package: pkg });
});

app.patch('/api/admin/packages/:id', requireAuth, requireOwner, (req: AuthedRequest, res) => {
  const db = loadDb();
  const pkg = db.servicePackages.find((p) => p.id === req.params.id);
  if (!pkg) {
    res.status(404).json({ error: 'প্যাকেজ পাওয়া যায়নি।' });
    return;
  }
  const b = req.body || {};
  if (typeof b.nameBn === 'string' && b.nameBn.trim()) pkg.nameBn = b.nameBn.trim().slice(0, 100);
  if (typeof b.nameEn === 'string' && b.nameEn.trim()) pkg.nameEn = b.nameEn.trim().slice(0, 100);
  if (typeof b.descriptionBn === 'string') pkg.descriptionBn = b.descriptionBn.trim().slice(0, 500);
  if (typeof b.descriptionEn === 'string') pkg.descriptionEn = b.descriptionEn.trim().slice(0, 500);
  if (Number.isFinite(Number(b.priceBdt)) && Number(b.priceBdt) >= 0) pkg.priceBdt = Math.round(Number(b.priceBdt));
  if (Number.isFinite(Number(b.durationDays)) && Number(b.durationDays) >= 1) pkg.durationDays = Math.round(Number(b.durationDays));
  if (Array.isArray(b.featuresBn)) pkg.featuresBn = b.featuresBn.map((f: unknown) => String(f).trim()).filter(Boolean).slice(0, 8);
  if (Array.isArray(b.featuresEn)) pkg.featuresEn = b.featuresEn.map((f: unknown) => String(f).trim()).filter(Boolean).slice(0, 8);
  if (typeof b.active === 'boolean') pkg.active = b.active;
  pkg.updatedAt = new Date().toISOString();
  logAudit(db, req.user!, 'PACKAGE_UPDATED', 'package', pkg.id, `${pkg.nameEn} active=${pkg.active} price=${pkg.priceBdt}`, getClientIp(req));
  saveDb(db);
  res.json({ package: pkg });
});

app.delete('/api/admin/packages/:id', requireAuth, requireOwner, (req: AuthedRequest, res) => {
  const db = loadDb();
  const idx = db.servicePackages.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'প্যাকেজ পাওয়া যায়নি।' });
    return;
  }
  const [removed] = db.servicePackages.splice(idx, 1);
  logAudit(db, req.user!, 'PACKAGE_DELETED', 'package', removed.id, removed.nameEn, getClientIp(req));
  saveDb(db);
  res.json({ ok: true });
});

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

app.get('/api/admin/ads', requireAuth, requireOwner, (_req, res) => {
  const db = loadDb();
  res.json({ ads: db.advertisements });
});

app.post('/api/admin/ads', requireAuth, requireOwner, (req: AuthedRequest, res) => {
  const b = req.body || {};
  const titleBn = String(b.titleBn || '').trim().slice(0, 120);
  const titleEn = String(b.titleEn || '').trim().slice(0, 120);
  const sponsorName = String(b.sponsorName || '').trim().slice(0, 100);
  const targetUrl = String(b.targetUrl || '').trim();
  if (!titleBn || !sponsorName || !isSafeHttpUrl(targetUrl)) {
    res.status(400).json({ error: 'শিরোনাম, স্পন্সরের নাম এবং বৈধ https:// বা http:// লিংক দিন।' });
    return;
  }
  const now = new Date().toISOString();
  const ad: AdvertisementRecord = {
    id: generateId(),
    titleBn,
    titleEn: titleEn || titleBn,
    bodyBn: String(b.bodyBn || '').trim().slice(0, 300),
    bodyEn: String(b.bodyEn || '').trim().slice(0, 300),
    sponsorName,
    targetUrl,
    placement: b.placement === 'sidebar' ? 'sidebar' : 'homepage_banner',
    active: b.active !== false,
    createdAt: now,
    updatedAt: now,
  };
  const db = loadDb();
  db.advertisements.unshift(ad);
  logAudit(db, req.user!, 'AD_CREATED', 'ad', ad.id, `${ad.sponsorName}: ${ad.titleEn}`, getClientIp(req));
  saveDb(db);
  res.status(201).json({ ad });
});

app.patch('/api/admin/ads/:id', requireAuth, requireOwner, (req: AuthedRequest, res) => {
  const db = loadDb();
  const ad = db.advertisements.find((a) => a.id === req.params.id);
  if (!ad) {
    res.status(404).json({ error: 'বিজ্ঞাপন পাওয়া যায়নি।' });
    return;
  }
  const b = req.body || {};
  if (typeof b.active === 'boolean') ad.active = b.active;
  if (typeof b.titleBn === 'string' && b.titleBn.trim()) ad.titleBn = b.titleBn.trim().slice(0, 120);
  if (typeof b.titleEn === 'string' && b.titleEn.trim()) ad.titleEn = b.titleEn.trim().slice(0, 120);
  if (typeof b.bodyBn === 'string') ad.bodyBn = b.bodyBn.trim().slice(0, 300);
  if (typeof b.bodyEn === 'string') ad.bodyEn = b.bodyEn.trim().slice(0, 300);
  if (typeof b.sponsorName === 'string' && b.sponsorName.trim()) ad.sponsorName = b.sponsorName.trim().slice(0, 100);
  if (typeof b.targetUrl === 'string' && isSafeHttpUrl(b.targetUrl.trim())) ad.targetUrl = b.targetUrl.trim();
  ad.updatedAt = new Date().toISOString();
  saveDb(db);
  res.json({ ad });
});

app.delete('/api/admin/ads/:id', requireAuth, requireOwner, (req: AuthedRequest, res) => {
  const db = loadDb();
  const idx = db.advertisements.findIndex((a) => a.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'বিজ্ঞাপন পাওয়া যায়নি।' });
    return;
  }
  db.advertisements.splice(idx, 1);
  saveDb(db);
  res.json({ ok: true });
});

app.get('/api/admin/contact-requests', requireAuth, requireAnyPermission(['matchmaking_assist']), (_req, res) => {
  const db = loadDb();
  res.json({ requests: db.contactRequests });
});

app.patch('/api/admin/contact-requests/:id', requireAuth, requireAnyPermission(['matchmaking_assist']), (req: AuthedRequest, res) => {
  const db = loadDb();
  const item = db.contactRequests.find((c) => c.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'অনুরোধ পাওয়া যায়নি।' });
    return;
  }
  if (['Pending', 'Owner Reviewing', 'Consent Approved', 'Declined'].includes(req.body?.status)) {
    item.status = req.body.status;
  }
  if (typeof req.body?.ownerNotes === 'string') {
    item.ownerNotes = req.body.ownerNotes.slice(0, 600);
  }
  item.updatedAt = new Date().toISOString();
  pushNotification(
    db,
    item.requesterUserId,
    `পরিচিতি অনুরোধ: ${item.status}`,
    `Contact Request: ${item.status}`,
    `প্রোফাইল ${item.targetProfileCode}-এর অনুরোধের অবস্থা এখন "${item.status}"। ${item.ownerNotes || ''}`,
    `Your request for ${item.targetProfileCode} is now ${item.status}. ${item.ownerNotes || ''}`,
    'introduction'
  );
  logAudit(db, req.user!, 'CONTACT_REQUEST_UPDATED', 'contact_request', item.id, `${item.targetProfileCode}: ${item.status}`, getClientIp(req));
  saveDb(db);
  res.json({ request: item });
});

// Platform Settings & CMS (Owner only)
app.get('/api/admin/settings', requireAuth, requireOwner, (_req, res) => {
  const db = loadDb();
  res.json({ settings: db.settings });
});

app.patch('/api/admin/settings', requireAuth, requireOwner, (req: AuthedRequest, res) => {
  const db = loadDb();
  const b = req.body || {};
  if (typeof b.contactPhone === 'string' && b.contactPhone.trim()) db.settings.contactPhone = b.contactPhone.trim().slice(0, 24);
  if (typeof b.whatsappPhone === 'string' && b.whatsappPhone.trim()) db.settings.whatsappPhone = b.whatsappPhone.trim().slice(0, 24);
  if (typeof b.bkashNumber === 'string' && b.bkashNumber.trim()) db.settings.bkashNumber = b.bkashNumber.trim().slice(0, 24);
  if (typeof b.secondaryBkashNumber === 'string') db.settings.secondaryBkashNumber = b.secondaryBkashNumber.trim().slice(0, 24);
  if (b.bkashGatewayMode === 'manual' || b.bkashGatewayMode === 'pgw_ready') db.settings.bkashGatewayMode = b.bkashGatewayMode;
  if (Number.isFinite(Number(b.vipFee)) && Number(b.vipFee) >= 0) db.settings.vipFee = Number(b.vipFee);
  if (Number.isFinite(Number(b.vipDurationDays)) && Number(b.vipDurationDays) >= 1) db.settings.vipDurationDays = Number(b.vipDurationDays);
  if (Number.isFinite(Number(b.regularStartHour))) db.settings.regularStartHour = Math.max(0, Math.min(23, Number(b.regularStartHour)));
  if (Number.isFinite(Number(b.regularEndHour))) db.settings.regularEndHour = Math.max(1, Math.min(24, Number(b.regularEndHour)));
  if (Number.isFinite(Number(b.vipStartHour))) db.settings.vipStartHour = Math.max(0, Math.min(23, Number(b.vipStartHour)));
  if (Number.isFinite(Number(b.vipEndHour))) db.settings.vipEndHour = Math.max(1, Math.min(24, Number(b.vipEndHour)));
  if (typeof b.aiEnabled === 'boolean') db.settings.aiEnabled = b.aiEnabled;
  if (typeof b.aiAllowSuggestions === 'boolean') db.settings.aiAllowSuggestions = b.aiAllowSuggestions;
  if (typeof b.aiCustomInstruction === 'string') db.settings.aiCustomInstruction = b.aiCustomInstruction.slice(0, 1200);
  if (b.cms && typeof b.cms === 'object') {
    const c = b.cms as Record<string, unknown>;
    const strFields = [
      'heroTitleBn',
      'heroTitleEn',
      'heroSubtitleBn',
      'heroSubtitleEn',
      'aboutBn',
      'aboutEn',
      'privacyBn',
      'privacyEn',
      'termsBn',
      'termsEn',
      'supportInfoBn',
      'supportInfoEn',
    ] as const;
    for (const key of strFields) {
      if (typeof c[key] === 'string') {
        db.settings.cms[key] = (c[key] as string).slice(0, 4000);
      }
    }
    if (Array.isArray(c.faqs)) {
      db.settings.cms.faqs = c.faqs
        .slice(0, 20)
        .map((item: unknown): FaqItem | null => {
          if (!item || typeof item !== 'object') return null;
          const f = item as Record<string, unknown>;
          const qBn = String(f.questionBn || '').trim().slice(0, 300);
          const aBn = String(f.answerBn || '').trim().slice(0, 1200);
          if (!qBn || !aBn) return null;
          return {
            id: typeof f.id === 'string' && f.id ? f.id : generateId(),
            questionBn: qBn,
            questionEn: String(f.questionEn || qBn).trim().slice(0, 300),
            answerBn: aBn,
            answerEn: String(f.answerEn || aBn).trim().slice(0, 1200),
          };
        })
        .filter((x): x is FaqItem => x !== null);
    }
  }
  db.settings.updatedAt = new Date().toISOString();
  logAudit(db, req.user!, 'SETTINGS_UPDATED', 'settings', 'platform', 'Owner updated platform settings & CMS', getClientIp(req));
  saveDb(db);
  res.json({ settings: db.settings });
});

// CSV Reports
app.get('/api/admin/reports/csv', requireAuth, requireOwner, (req: AuthedRequest, res) => {
  const db = loadDb();
  const type = String(req.query.type || 'biodatas');
  let lines: string[] = [];

  if (type === 'payments') {
    lines.push(['Receipt', 'ServiceType', 'Package', 'User', 'Phone', 'Amount(BDT)', 'TargetBkash', 'bKashTrxID', 'Sender', 'Status', 'Date'].map(escapeCsvCell).join(','));
    for (const p of db.payments) {
      lines.push(
        [p.receiptCode, p.serviceType || 'vip', p.packageName || 'VIP', p.userName, p.userPhone, p.amount, p.bkashTargetNumber || p.bkashNumber, p.transactionId, p.senderNumber, p.status, p.createdAt]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  } else if (type === 'users') {
    lines.push(['Name', 'Role', 'Phone', 'Email', 'VIP', 'Status', 'CreatedAt'].map(escapeCsvCell).join(','));
    for (const u of db.users) {
      lines.push([u.fullName, u.role, u.phone, u.email, u.vipStatus, u.status, u.createdAt].map(escapeCsvCell).join(','));
    }
  } else if (type === 'audit') {
    lines.push(['Time', 'Actor', 'Role', 'Action', 'Target', 'Details', 'IP'].map(escapeCsvCell).join(','));
    for (const l of db.auditLogs) {
      lines.push([l.timestamp, l.actorName, l.actorRole, l.action, `${l.targetType}:${l.targetId}`, l.details, l.ip].map(escapeCsvCell).join(','));
    }
  } else {
    lines.push(['Code', 'Name', 'Gender', 'Age', 'Marital', 'District', 'Education', 'Profession', 'Phone', 'Status', 'CreatedAt'].map(escapeCsvCell).join(','));
    for (const b of db.biodatas) {
      lines.push(
        [b.profileCode, b.fullName, b.gender, b.age, b.maritalStatus, b.district, b.educationLevel, b.occupation, b.phone, b.status, b.createdAt]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  }

  logAudit(db, req.user!, 'REPORT_DOWNLOADED', 'report', type, `Exported CSV report: ${type}`, getClientIp(req));
  saveDb(db);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="sylheti_gotok_${type}_${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send('\uFEFF' + lines.join('\n'));
});

// JSON Database Backup & Restore (Owner only)
app.get('/api/admin/backup', requireAuth, requireOwner, (req: AuthedRequest, res) => {
  const db = loadDb();
  logAudit(db, req.user!, 'BACKUP_DOWNLOADED', 'database', 'full', 'Owner exported JSON backup', getClientIp(req));
  saveDb(db);
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="sylheti_gotok_backup_${new Date().toISOString().slice(0, 10)}.json"`);
  res.send(JSON.stringify(db, null, 2));
});

app.post('/api/admin/restore', requireAuth, requireOwner, (req: AuthedRequest, res) => {
  const body = req.body;
  if (!body || !Array.isArray(body.users) || !Array.isArray(body.biodatas)) {
    res.status(400).json({ error: 'অবৈধ ব্যাকআপ ফাইল।' });
    return;
  }
  replaceDbFromBackup(body as DatabaseSchema);
  const db = loadDb();
  logAudit(db, req.user!, 'BACKUP_RESTORED', 'database', 'full', 'Owner restored database from backup', getClientIp(req));
  saveDb(db);
  res.json({ ok: true });
});

// Global error handler for API
app.use('/api', (err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled API error:', err);
  res.status(500).json({ error: err.message || 'সার্ভারে সমস্যা হয়েছে।' });
});

// ======================== VITE DEV / PROD STATIC SERVING ========================

async function startServer() {
  loadDb(); // ensure directories & db file initialized
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SYLHETI GOTOK server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
