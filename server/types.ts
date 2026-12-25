export type UserRole = 'user' | 'owner' | 'manager' | 'employee' | 'support';
export type RegistrationType = 'bride' | 'groom' | 'guardian';
export type BiodataStatus =
  | 'Pending'
  | 'Under Review'
  | 'Approved'
  | 'Suitable Match Found'
  | 'Family Introduction'
  | 'Completed'
  | 'Rejected';

export type MatchStage =
  | 'Suggested'
  | 'Family Contacted'
  | 'Bride Consent'
  | 'Groom Consent'
  | 'Introduction Arranged'
  | 'Completed'
  | 'Closed';

export type DocumentCategory =
  | 'profile_photo'
  | 'additional_photo'
  | 'biodata_pdf'
  | 'cv'
  | 'certificate';

export type PaymentStatus = 'Pending' | 'Approved' | 'Rejected';
export type VipStatus = 'free' | 'active' | 'expired' | 'suspended';
export type ServiceType = 'vip' | 'promotion' | 'matching_assist' | 'featured_service';

export const ALL_PERMISSIONS = [
  'customer_service',
  'biodata_entry',
  'biodata_review',
  'photo_verification',
  'cv_verification',
  'payment_checking',
  'vip_support',
  'user_assistance',
  'notification_management',
  'matchmaking_assist',
  'view_reports',
  'manage_tasks',
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

export const PERMISSION_LABELS: Record<Permission, { bn: string; en: string }> = {
  customer_service: { bn: 'গ্রাহক সেবা', en: 'Customer Service' },
  biodata_entry: { bn: 'বায়োডাটা এন্ট্রি', en: 'Biodata Entry' },
  biodata_review: { bn: 'বায়োডাটা পর্যালোচনা', en: 'Biodata Review' },
  photo_verification: { bn: 'ছবি যাচাই', en: 'Photo Verification' },
  cv_verification: { bn: 'সিভি যাচাই', en: 'CV Verification' },
  payment_checking: { bn: 'পেমেন্ট যাচাই', en: 'Payment Checking' },
  vip_support: { bn: 'ভিআইপি সহায়তা', en: 'VIP Support' },
  user_assistance: { bn: 'ব্যবহারকারী সহায়তা', en: 'User Assistance' },
  notification_management: { bn: 'নোটিফিকেশন ব্যবস্থাপনা', en: 'Notification Management' },
  matchmaking_assist: { bn: 'ম্যাচমেকিং সহায়তা', en: 'Matchmaking Assist' },
  view_reports: { bn: 'রিপোর্ট দেখা', en: 'View Reports' },
  manage_tasks: { bn: 'কর্মী দায়িত্ব ব্যবস্থাপনা', en: 'Manage Employee Tasks' },
};

export interface PrivacySettings {
  hidePhoto: boolean;
  hidePhone: boolean;
  allowMatchSuggestions: boolean;
}

export interface UserRecord {
  id: string;
  role: UserRole;
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  passwordSalt: string;
  registrationType?: RegistrationType;
  gender?: 'Female' | 'Male';
  permissions: Permission[];
  status: 'active' | 'suspended' | 'deletion_requested';
  mfaEnabled: boolean;
  trustedDeviceKeys: string[];
  vipStatus: VipStatus;
  vipActivatedAt?: string;
  vipExpiresAt?: string;
  createdBy?: string;
  deletionRequestedAt?: string;
  privacySettings: PrivacySettings;
  createdAt: string;
  updatedAt: string;
}

export interface SessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  deviceKey: string;
  deviceLabel: string;
  userAgent: string;
  ip: string;
  trusted: boolean;
  revoked: boolean;
  createdAt: string;
  lastActiveAt: string;
}

export interface OtpRecord {
  id: string;
  userId: string;
  codeHash: string;
  purpose: 'login_mfa' | 'password_reset';
  deviceKey?: string;
  deviceLabel?: string;
  expiresAt: string;
  used: boolean;
  createdAt: string;
}

export interface LoginHistoryRecord {
  id: string;
  userId: string;
  identifier: string;
  deviceLabel: string;
  ip: string;
  userAgent: string;
  status: 'success' | 'mfa_required' | 'failed' | 'revoked';
  timestamp: string;
}

export interface BiodataRecord {
  id: string;
  profileCode: string;
  userId: string;
  registrationType: RegistrationType;
  // Personal
  fullName: string;
  dob: string;
  age: number;
  gender: 'Female' | 'Male';
  religion: string;
  maritalStatus: string;
  height: string;
  presentAddress: string;
  permanentAddress: string;
  district: string;
  upazila: string;
  phone: string;
  email: string;
  // Education
  educationLevel: string;
  institution: string;
  qualifications: string;
  certificatesNote: string;
  // Professional
  occupation: string;
  profession: string;
  workplace: string;
  incomeRange: string;
  // Family
  fatherName: string;
  motherName: string;
  familyBackground: string;
  familyOccupation: string;
  familyMembers: string;
  guardianName: string;
  guardianRelation: string;
  guardianPhone: string;
  // Preferences
  prefAgeMin: number;
  prefAgeMax: number;
  prefEducation: string;
  prefProfession: string;
  prefDistrict: string;
  prefFamily: string;
  additionalExpectations: string;
  // Meta & workflow
  consentToMatchmaking: boolean;
  status: BiodataStatus;
  assignedTo?: string;
  matchmakingNotes: string;
  completionPct: number;
  promotedUntil?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentRecord {
  id: string;
  userId: string;
  biodataId?: string;
  category: DocumentCategory;
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  verified: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
  createdAt: string;
}

export interface MatchLinkRecord {
  id: string;
  brideBiodataId: string;
  groomBiodataId: string;
  createdBy: string;
  stage: MatchStage;
  brideConsent: boolean;
  groomConsent: boolean;
  sharedPhoneConsent: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContactRequestRecord {
  id: string;
  requesterUserId: string;
  requesterName: string;
  requesterPhone: string;
  targetProfileCode: string;
  targetBiodataId: string;
  message: string;
  status: 'Pending' | 'Owner Reviewing' | 'Consent Approved' | 'Declined';
  ownerNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServicePackageRecord {
  id: string;
  serviceType: ServiceType;
  nameBn: string;
  nameEn: string;
  descriptionBn: string;
  descriptionEn: string;
  priceBdt: number;
  durationDays: number;
  featuresBn: string[];
  featuresEn: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdvertisementRecord {
  id: string;
  titleBn: string;
  titleEn: string;
  bodyBn: string;
  bodyEn: string;
  sponsorName: string;
  targetUrl: string;
  imageUrl?: string;
  placement: 'homepage_banner' | 'sidebar';
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  receiptCode: string;
  userId: string;
  userName: string;
  userPhone: string;
  method: 'bKash';
  bkashNumber: string;
  bkashTargetNumber?: string;
  amount: number;
  transactionId: string;
  senderNumber: string;
  membershipPlan: 'VIP' | string;
  serviceType?: ServiceType;
  packageId?: string;
  packageName?: string;
  durationDays?: number;
  status: PaymentStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  userId: string; // 'all' or specific user id
  titleBn: string;
  titleEn: string;
  messageBn: string;
  messageEn: string;
  type:
    | 'registration'
    | 'biodata'
    | 'status'
    | 'payment'
    | 'vip'
    | 'introduction'
    | 'support'
    | 'announcement';
  readBy: string[];
  createdAt: string;
}

export interface SupportReply {
  id: string;
  senderId: string;
  senderRole: UserRole;
  senderName: string;
  text: string;
  createdAt: string;
}

export interface SupportTicketRecord {
  id: string;
  userId?: string;
  name: string;
  phone: string;
  subject: string;
  message: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  assignedTo?: string;
  replies: SupportReply[];
  createdAt: string;
  updatedAt: string;
}

export interface MatchRequestRecord {
  id: string;
  userId?: string;
  requesterName: string;
  phone: string;
  preferredGender: 'Bride' | 'Groom';
  preferredAgeRange: string;
  preferredDistrict: string;
  preferredEducation: string;
  notes: string;
  status: 'New' | 'Reviewed' | 'Contacted';
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  ip: string;
  timestamp: string;
}

export interface FaqItem {
  id: string;
  questionBn: string;
  questionEn: string;
  answerBn: string;
  answerEn: string;
}

export interface CmsContent {
  heroTitleBn: string;
  heroTitleEn: string;
  heroSubtitleBn: string;
  heroSubtitleEn: string;
  aboutBn: string;
  aboutEn: string;
  privacyBn: string;
  privacyEn: string;
  termsBn: string;
  termsEn: string;
  supportInfoBn: string;
  supportInfoEn: string;
  faqs: FaqItem[];
}

export interface PlatformSettings {
  appName: string;
  contactPhone: string;
  whatsappPhone: string;
  bkashNumber: string;
  secondaryBkashNumber: string;
  bkashGatewayMode: 'manual' | 'pgw_ready';
  vipFee: number;
  vipDurationDays: number;
  regularStartHour: number;
  regularEndHour: number;
  vipStartHour: number;
  vipEndHour: number;
  aiEnabled: boolean;
  aiAllowSuggestions: boolean;
  aiCustomInstruction: string;
  cms: CmsContent;
  updatedAt: string;
}

export interface EmployeeTaskRecord {
  id: string;
  title: string;
  description: string;
  assignedTo: string;
  assignedBy: string;
  status: 'Pending' | 'In Progress' | 'Completed';
  createdAt: string;
  updatedAt: string;
}

export interface DatabaseSchema {
  version: number;
  sequenceCounter: number;
  users: UserRecord[];
  sessions: SessionRecord[];
  otpCodes: OtpRecord[];
  loginHistory: LoginHistoryRecord[];
  biodatas: BiodataRecord[];
  documents: DocumentRecord[];
  matchLinks: MatchLinkRecord[];
  contactRequests: ContactRequestRecord[];
  servicePackages: ServicePackageRecord[];
  advertisements: AdvertisementRecord[];
  payments: PaymentRecord[];
  notifications: NotificationRecord[];
  supportTickets: SupportTicketRecord[];
  matchRequests: MatchRequestRecord[];
  auditLogs: AuditLogRecord[];
  employeeTasks: EmployeeTaskRecord[];
  settings: PlatformSettings;
}
