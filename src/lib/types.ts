export type Language = 'bn' | 'en';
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

export type DocumentCategory =
  | 'profile_photo'
  | 'additional_photo'
  | 'biodata_pdf'
  | 'cv'
  | 'certificate';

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

export interface AuthUser {
  id: string;
  role: UserRole;
  fullName: string;
  email: string;
  phone: string;
  registrationType?: RegistrationType;
  gender?: 'Female' | 'Male';
  permissions: Permission[];
  status: 'active' | 'suspended' | 'deletion_requested';
  mfaEnabled: boolean;
  vipStatus: 'free' | 'active' | 'expired' | 'suspended';
  vipActivatedAt?: string;
  vipExpiresAt?: string;
  deletionRequestedAt?: string;
  privacySettings: {
    hidePhoto: boolean;
    hidePhone: boolean;
    allowMatchSuggestions: boolean;
  };
  createdAt: string;
  updatedAt: string;
  hasBiodata?: boolean;
  biodataStatus?: BiodataStatus | null;
  actionsCount?: number;
}

export type ServiceType = 'vip' | 'promotion' | 'matching_assist' | 'featured_service';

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

export interface ServicePackageItem {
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

export interface AdvertisementItem {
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

export interface SmartMatchSuggestion {
  profileCode: string;
  age: number;
  gender: 'Female' | 'Male';
  district: string;
  educationLevel: string;
  occupation: string;
  maritalStatus: string;
  religion: string;
  height?: string;
  promoted: boolean;
  matchReasons: string[];
}

export interface ContactRequestItem {
  id: string;
  requesterUserId?: string;
  requesterName?: string;
  requesterPhone?: string;
  targetProfileCode: string;
  targetBiodataId?: string;
  message: string;
  status: 'Pending' | 'Owner Reviewing' | 'Consent Approved' | 'Declined';
  ownerNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformSettings {
  appName: string;
  contactPhone: string;
  whatsappPhone: string;
  bkashNumber: string;
  secondaryBkashNumber?: string;
  bkashGatewayMode?: 'manual' | 'pgw_ready';
  vipFee: number;
  vipDurationDays: number;
  regularStartHour: number;
  regularEndHour: number;
  vipStartHour: number;
  vipEndHour: number;
  aiEnabled: boolean;
  aiAllowSuggestions?: boolean;
  aiCustomInstruction?: string;
  cms?: CmsContent;
}

export interface ServiceStatus {
  bangladeshTime: string;
  regularOpen: boolean;
  vipOpen: boolean;
  regularWindowLabel: string;
  vipWindowLabel: string;
}

export interface PublicInfo {
  ownerExists: boolean;
  googleSignInEnabled?: boolean;
  settings: PlatformSettings;
  packages?: ServicePackageItem[];
  ads?: AdvertisementItem[];
  serviceStatus: ServiceStatus;
  stats: {
    totalProfiles: number;
    approvedProfiles: number;
    completedMatches: number;
  };
}

export interface DocumentItem {
  id: string;
  userId: string;
  biodataId?: string;
  category: DocumentCategory;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  verified: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
  createdAt: string;
}

export interface BiodataItem {
  id: string;
  profileCode: string;
  userId: string;
  registrationType: RegistrationType;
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
  educationLevel: string;
  institution: string;
  qualifications: string;
  certificatesNote: string;
  occupation: string;
  profession: string;
  workplace: string;
  incomeRange: string;
  fatherName: string;
  motherName: string;
  familyBackground: string;
  familyOccupation: string;
  familyMembers: string;
  guardianName: string;
  guardianRelation: string;
  guardianPhone: string;
  prefAgeMin: number;
  prefAgeMax: number;
  prefEducation: string;
  prefProfession: string;
  prefDistrict: string;
  prefFamily: string;
  additionalExpectations: string;
  consentToMatchmaking: boolean;
  status: BiodataStatus;
  assignedTo?: string;
  matchmakingNotes: string;
  completionPct: number;
  promotedUntil?: string;
  vipStatus?: string;
  documents?: DocumentItem[];
  documentsCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentItem {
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
  membershipPlan: string;
  serviceType?: ServiceType;
  packageId?: string;
  packageName?: string;
  durationDays?: number;
  status: 'Pending' | 'Approved' | 'Rejected';
  rejectionReason?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  titleBn: string;
  titleEn: string;
  messageBn: string;
  messageEn: string;
  type: string;
  read: boolean;
  createdAt: string;
}

export interface SupportTicketItem {
  id: string;
  userId?: string;
  name: string;
  phone: string;
  subject: string;
  message: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  replies: {
    id: string;
    senderRole: UserRole;
    senderName: string;
    text: string;
    createdAt: string;
  }[];
  createdAt: string;
}

export interface SessionItem {
  id: string;
  deviceLabel: string;
  ip: string;
  trusted: boolean;
  createdAt: string;
  lastActiveAt: string;
  isCurrent: boolean;
}

export interface LoginHistoryItem {
  id: string;
  identifier: string;
  deviceLabel: string;
  ip: string;
  status: string;
  timestamp: string;
}

export interface MatchLinkItem {
  id: string;
  brideBiodataId: string;
  groomBiodataId: string;
  stage: string;
  brideConsent: boolean;
  groomConsent: boolean;
  sharedPhoneConsent: boolean;
  notes: string;
  bride: BiodataItem | null;
  groom: BiodataItem | null;
  createdAt: string;
  updatedAt: string;
}

export interface MatchRequestItem {
  id: string;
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

export interface AuditLogItem {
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

export interface EmployeeTaskItem {
  id: string;
  title: string;
  description: string;
  assignedTo: string;
  assignedBy: string;
  status: 'Pending' | 'In Progress' | 'Completed';
  createdAt: string;
}
