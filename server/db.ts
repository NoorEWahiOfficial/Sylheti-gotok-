import fs from 'node:fs';
import path from 'node:path';
import type { CmsContent, DatabaseSchema, PlatformSettings, ServicePackageRecord } from './types.ts';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
export const DB_FILE = path.resolve(DATA_DIR, 'sylheti_gotok.json');

export const DEFAULT_CMS: CmsContent = {
  heroTitleBn: 'সিলেটি ঘটক — বিশ্বস্ত, মার্জিত ও গোপনীয় ডিজিটাল ঘটকালি',
  heroTitleEn: 'SYLHETI GHOTOK — Trusted, Refined & Private Matchmaking',
  heroSubtitleBn:
    'সিলেটের পারিবারিক ঐতিহ্য ও আধুনিক নিরাপত্তার সমন্বয়ে আপনার পছন্দের পাত্র-পাত্রী খুঁজুন। প্রতিটি বায়োডাটা, ছবি এবং তথ্য শুধুমাত্র মালিক ও অনুমোদিত কর্মীদের গোপনীয় তত্ত্বাবধানে থাকে।',
  heroSubtitleEn:
    'Uniting Sylheti family heritage with discreet digital privacy. Every submitted biodata, photograph, and personal detail is reviewed privately by our Owner and authorized staff.',
  aboutBn:
    'সিলেটি ঘটক (SYLHETI GHOTOK) একটি বিশ্বস্ত, পারিবারিক ও সম্পূর্ণ গোপনীয় ডিজিটাল ঘটকালি প্ল্যাটফর্ম। সিলেট বিভাগসহ সারা বাংলাদেশ ও প্রবাসী বাঙালি পরিবারগুলোর জন্য সম্মানজনক ও নিরাপদ উপায়ে পাত্র-পাত্রী পরিচিতির ব্যবস্থা করা হয়।',
  aboutEn:
    'SYLHETI GHOTOK is a trusted, family-oriented digital matrimonial platform serving families across Sylhet Division, Bangladesh, and expatriate Bengali communities worldwide with complete discretion.',
  privacyBn:
    '১. সকল বায়োডাটা, ফোন নম্বর, পারিবারিক তথ্য ও ছবি সম্পূর্ণ গোপনীয় থাকে এবং কখনোই সাধারণ ব্যবহারকারীদের কাছে প্রকাশ করা হয় না।\n২. উভয় পরিবারের স্পষ্ট সম্মতি ও মালিকের অনুমোদন ছাড়া কোনো যোগাযোগ নম্বর বিনিময় করা হয় না।\n৩. পাসওয়ার্ড নিরাপদ scrypt হ্যাশিংয়ে সংরক্ষিত থাকে এবং অ্যাডমিন কার্যক্রম অডিট লগে লিপিবদ্ধ হয়।',
  privacyEn:
    '1. All biodatas, phone numbers, family details, and photos remain strictly private and are never shown publicly.\n2. Contact details are never shared without explicit mutual consent and Owner approval.\n3. Passwords use salted scrypt hashing and administrative actions are audited.',
  termsBn:
    '১. শুধুমাত্র ১৮ বছর বা তার বেশি বয়সী প্রাপ্তবয়স্ক পাত্র-পাত্রী অথবা তাঁদের বৈধ অভিভাবক নিবন্ধন করতে পারবেন।\n২. প্রদত্ত সকল তথ্য সত্য ও নির্ভুল হতে হবে।\n৩. ভিআইপি, প্রোফাইল প্রমোশন বা সহায়তা সেবার মাধ্যমে অগ্রাধিকার বিবেচনা পাওয়া যায়—কোনো বিবাহের নিশ্চয়তা প্রদান করা হয় না।\n৪. পেমেন্ট যাচাইয়ের পরই যেকোনো পেইড সেবা সক্রিয় করা হয়।',
  termsEn:
    '1. Only adults aged 18+ or their authorized family guardians may register.\n2. All submitted details must be truthful and accurate.\n3. VIP, profile promotion, and matching assistance offer priority consideration—no marriage guarantee is promised.\n4. Paid services activate strictly after admin transaction verification.',
  supportInfoBn:
    'যেকোনো প্রশ্ন, বায়োডাটা সহায়তা অথবা বিকাশ পেমেন্ট যাচাইয়ের জন্য নিয়মিত সকাল ৯:০০ – রাত ১০:০০ এবং ভিআইপি সদস্যদের জন্য রাত ১২:০০ পর্যন্ত (বাংলাদেশ সময়) যোগাযোগ করুন।',
  supportInfoEn:
    'Reach our support team between 9:00 AM – 10:00 PM (Regular) and 9:00 AM – 12:00 AM (VIP) Bangladesh Time for biodata or bKash verification help.',
  faqs: [
    {
      id: 'faq-1',
      questionBn: 'আমার বায়োডাটা ও ছবি কি অন্য সাধারণ মানুষ দেখতে পারবে?',
      questionEn: 'Can other regular users see my private biodata or photo?',
      answerBn:
        'না। আপনার জমা দেওয়া নাম, ফোন নম্বর, ঠিকানা, ছবি ও সিভি সম্পূর্ণ গোপনীয় থাকে। শুধুমাত্র আপনি, মালিক এবং অনুমোদিত কর্মীরা এটি দেখতে পারবেন।',
      answerEn:
        'No. Your name, phone number, address, photos, and CV remain strictly private—accessible only to you, the Owner, and authorized staff.',
    },
    {
      id: 'faq-2',
      questionBn: 'বিকাশে টাকা পাঠানোর কতক্ষণ পর ভিআইপি সক্রিয় হয়?',
      questionEn: 'When does VIP activate after bKash payment?',
      answerBn:
        'আপনার বিকাশ ট্রানজেকশন আইডি (TrxID) জমা দেওয়ার পর অ্যাডমিন তা যাচাই করবেন। যাচাই সফল হলেই আপনার ভিআইপি সদস্যপদ ও মেয়াদ স্বয়ংক্রিয়ভাবে চালু হয়ে যাবে।',
      answerEn:
        'After you submit your bKash Transaction ID (TrxID), our admin verifies the transaction manually. VIP activates immediately upon successful verification.',
    },
    {
      id: 'faq-3',
      questionBn: 'ভিআইপি নিলে কি বিয়ের নিশ্চয়তা পাওয়া যায়?',
      questionEn: 'Does VIP guarantee marriage?',
      answerBn:
        'না। আমরা কোনো বিবাহের নিশ্চয়তা দিই না। ভিআইপি সদস্যরা অগ্রাধিকার পর্যালোচনা, ম্যাচমেকিং বিবেচনা ও বর্ধিত ভিআইপি সাপোর্ট সুবিধা পান।',
      answerEn:
        'No. We do not guarantee marriage. VIP provides priority biodata review, priority matchmaking consideration, and extended support hours.',
    },
  ],
};

export function createDefaultPackages(): ServicePackageRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'pkg-vip-standard',
      serviceType: 'vip',
      nameBn: 'ভিআইপি মেম্বারশিপ (৩০ দিন)',
      nameEn: 'VIP Membership (30 Days)',
      descriptionBn: 'অগ্রাধিকার বায়োডাটা পর্যালোচনা, বিশেষ ম্যাচমেকিং বিবেচনা ও বর্ধিত সাপোর্ট সময়।',
      descriptionEn: 'Priority biodata review, priority matchmaking consideration, and extended VIP support hours.',
      priceBdt: 300,
      durationDays: 30,
      featuresBn: [
        'অগ্রাধিকার ভিত্তিতে বায়োডাটা যাচাই',
        'বিশেষ ভিআইপি ব্যাজ ও ড্যাশবোর্ড',
        'রাত ১২:০০ পর্যন্ত বর্ধিত সাপোর্ট',
        'কোনো বিবাহের নিশ্চয়তা নেই',
      ],
      featuresEn: [
        'Priority biodata review',
        'Verified VIP badge & dashboard',
        'Extended support until 12:00 AM',
        'No guaranteed marriage',
      ],
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'pkg-profile-promo',
      serviceType: 'promotion',
      nameBn: 'প্রিমিয়াম প্রোফাইল প্রমোশন (১৫ দিন)',
      nameEn: 'Promoted Profile Listing (15 Days)',
      descriptionBn: 'স্মার্ট ম্যাচিং তালিকায় “প্রমোটেড” লেবেলসহ পরিচয় গোপন রেখে অগ্রাধিকার প্রদর্শন।',
      descriptionEn: 'Clearly labeled anonymized "Promoted" placement in owner-approved smart matching suggestions.',
      priceBdt: 200,
      durationDays: 15,
      featuresBn: [
        'স্পষ্টভাবে চিহ্নিত “প্রমোটেড” ব্যাজ',
        'তথ্যের সম্পূর্ণ গোপনীয়তা বজায় থাকে',
        'মেয়াদ শেষে স্বয়ংক্রিয় সমাপ্তি',
      ],
      featuresEn: [
        'Clearly labeled "Promoted" tag',
        'Full personal data privacy preserved',
        'Automatic expiry after duration',
      ],
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'pkg-matching-assist',
      serviceType: 'matching_assist',
      nameBn: 'বিশেষ ব্যক্তিগত ঘটকালি সহায়তা',
      nameEn: 'Dedicated Human Matching Assistance',
      descriptionBn: 'অভিজ্ঞ ঘটক টিমের মাধ্যমে পরিবারগুলোর সাথে সরাসরি সমন্বয় ও প্রস্তাব বাছাই সহায়তা।',
      descriptionEn: 'Additional human-assisted matching and family coordination support from our experienced team.',
      priceBdt: 1000,
      durationDays: 30,
      featuresBn: [
        'ব্যক্তিগত ম্যাচমেকার ফলো-আপ',
        'পরিবারের সম্মতি ও পরিচিতি সমন্বয়',
        'কোনো বিবাহের নিশ্চয়তা নেই',
      ],
      featuresEn: [
        'Personal matchmaker follow-up',
        'Family consent & introduction coordination',
        'No marriage guarantee',
      ],
      active: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

const DEFAULT_SETTINGS: PlatformSettings = {
  appName: 'SYLHETI GHOTOK',
  contactPhone: '01778897976',
  whatsappPhone: '01778897976',
  bkashNumber: '01316162043',
  secondaryBkashNumber: '',
  bkashGatewayMode: 'manual',
  vipFee: 300,
  vipDurationDays: 30,
  regularStartHour: 9,
  regularEndHour: 22,
  vipStartHour: 9,
  vipEndHour: 24,
  aiEnabled: true,
  aiAllowSuggestions: true,
  aiCustomInstruction:
    'সর্বদা ভদ্র, পারিবারিক ও সম্মানজনক ভাষায় উত্তর দিন। বাংলা, সিলেটি আঞ্চলিক প্রকাশ এবং ইংরেজি বুঝে সহজ উত্তর দিন। কোনো ব্যক্তিগত ফোন নম্বর, নাম বা ঠিকানা কখনো প্রকাশ করবেন না।',
  cms: DEFAULT_CMS,
  updatedAt: new Date().toISOString(),
};

function createEmptyDb(): DatabaseSchema {
  return {
    version: 2,
    sequenceCounter: 1,
    users: [],
    sessions: [],
    otpCodes: [],
    loginHistory: [],
    biodatas: [],
    documents: [],
    matchLinks: [],
    contactRequests: [],
    servicePackages: createDefaultPackages(),
    advertisements: [],
    payments: [],
    notifications: [
      {
        id: 'welcome-announcement',
        userId: 'all',
        titleBn: 'সিলেটি ঘটকে আপনাকে স্বাগতম',
        titleEn: 'Welcome to Sylheti Ghotok',
        messageBn:
          'আপনার সকল বায়োডাটা, ছবি এবং সিভি সম্পূর্ণ গোপনীয়তার সাথে সংরক্ষিত থাকে। আমাদের নিয়মিত সেবা সকাল ৯:০০ – রাত ১০:০০ এবং ভিআইপি সেবা সকাল ৯:০০ – রাত ১২:০০ (বাংলাদেশ সময়)।',
        messageEn:
          'All submitted biodatas, photographs, and CVs remain strictly private. Regular service runs 9:00 AM – 10:00 PM and VIP service runs 9:00 AM – 12:00 AM (Bangladesh Time).',
        type: 'announcement',
        readBy: [],
        createdAt: new Date().toISOString(),
      },
    ],
    supportTickets: [],
    matchRequests: [],
    auditLogs: [],
    employeeTasks: [],
    settings: { ...DEFAULT_SETTINGS, cms: { ...DEFAULT_CMS, faqs: [...DEFAULT_CMS.faqs] } },
  };
}

let cachedDb: DatabaseSchema | null = null;

function ensureDirectories(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function loadDb(): DatabaseSchema {
  ensureDirectories();
  if (cachedDb) {
    return cachedDb;
  }
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
      const fallback = createEmptyDb();
      const mergedSettings: PlatformSettings = {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
        cms: {
          ...DEFAULT_CMS,
          ...(parsed.settings?.cms ?? {}),
          faqs: Array.isArray(parsed.settings?.cms?.faqs)
            ? parsed.settings!.cms!.faqs
            : DEFAULT_CMS.faqs,
        },
      };
      cachedDb = {
        ...fallback,
        ...parsed,
        version: 2,
        settings: mergedSettings,
        users: Array.isArray(parsed.users) ? parsed.users : [],
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        otpCodes: Array.isArray(parsed.otpCodes) ? parsed.otpCodes : [],
        loginHistory: Array.isArray(parsed.loginHistory) ? parsed.loginHistory : [],
        biodatas: Array.isArray(parsed.biodatas) ? parsed.biodatas : [],
        documents: Array.isArray(parsed.documents) ? parsed.documents : [],
        matchLinks: Array.isArray(parsed.matchLinks) ? parsed.matchLinks : [],
        contactRequests: Array.isArray(parsed.contactRequests) ? parsed.contactRequests : [],
        servicePackages:
          Array.isArray(parsed.servicePackages) && parsed.servicePackages.length > 0
            ? parsed.servicePackages
            : createDefaultPackages(),
        advertisements: Array.isArray(parsed.advertisements) ? parsed.advertisements : [],
        payments: Array.isArray(parsed.payments) ? parsed.payments : [],
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : fallback.notifications,
        supportTickets: Array.isArray(parsed.supportTickets) ? parsed.supportTickets : [],
        matchRequests: Array.isArray(parsed.matchRequests) ? parsed.matchRequests : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        employeeTasks: Array.isArray(parsed.employeeTasks) ? parsed.employeeTasks : [],
      };
      return cachedDb;
    } catch (err) {
      console.error('Failed to read database file, starting fresh backup:', err);
      const corruptBackup = path.resolve(DATA_DIR, `corrupt_backup_${Date.now()}.json`);
      fs.copyFileSync(DB_FILE, corruptBackup);
    }
  }
  cachedDb = createEmptyDb();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: DatabaseSchema): void {
  ensureDirectories();
  const tmpFile = path.resolve(DATA_DIR, `sylheti_gotok.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, DB_FILE);
  cachedDb = db;
}

export function nextCode(db: DatabaseSchema, prefix: string): string {
  const num = db.sequenceCounter++;
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${String(num).padStart(4, '0')}`;
}

export function replaceDbFromBackup(nextData: DatabaseSchema): void {
  ensureDirectories();
  const fallback = createEmptyDb();
  const sanitized: DatabaseSchema = {
    ...fallback,
    ...nextData,
    settings: {
      ...DEFAULT_SETTINGS,
      ...(nextData.settings ?? {}),
      cms: { ...DEFAULT_CMS, ...(nextData.settings?.cms ?? {}) },
    },
    servicePackages:
      Array.isArray(nextData.servicePackages) && nextData.servicePackages.length > 0
        ? nextData.servicePackages
        : createDefaultPackages(),
    advertisements: Array.isArray(nextData.advertisements) ? nextData.advertisements : [],
    contactRequests: Array.isArray(nextData.contactRequests) ? nextData.contactRequests : [],
  };
  saveDb(sanitized);
}
