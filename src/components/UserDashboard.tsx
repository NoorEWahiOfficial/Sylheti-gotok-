import React, { useEffect, useState } from 'react';
import {
  FileText,
  UploadCloud,
  Crown,
  Bell,
  Bot,
  MessageSquare,
  Shield,
  LogOut,
  Phone,
  Smartphone,
  Trash2,
  CheckCircle2,
  ArrowLeft,
  Printer,
  HeartHandshake,
  Sparkles,
  Calendar,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { statusLabel } from '../lib/i18n';
import type {
  AuthUser,
  BiodataItem,
  ContactRequestItem,
  DocumentItem,
  Language,
  NotificationItem,
  PaymentItem,
  PlatformSettings,
  ServicePackageItem,
  ServiceStatus,
  SessionItem,
  SmartMatchSuggestion,
  SupportTicketItem,
} from '../lib/types';
import { BiodataForm } from './BiodataForm';
import { DocumentUploader } from './DocumentUploader';
import { AiAssistantPanel } from './AiAssistantPanel';

interface UserDashboardProps {
  user: AuthUser;
  language: Language;
  settings: PlatformSettings;
  serviceStatus: ServiceStatus;
  onUserUpdated: (user: AuthUser) => void;
  onLogout: () => void;
  onBackHome: () => void;
}

type UserTab =
  | 'overview'
  | 'biodata'
  | 'uploads'
  | 'matching'
  | 'vip'
  | 'notifications'
  | 'ai'
  | 'support'
  | 'settings';

export function UserDashboard({
  user,
  language,
  settings,
  serviceStatus,
  onUserUpdated,
  onLogout,
  onBackHome,
}: UserDashboardProps) {
  const bn = language === 'bn';
  const [tab, setTab] = useState<UserTab>('overview');
  const [biodata, setBiodata] = useState<BiodataItem | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [packages, setPackages] = useState<ServicePackageItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [suggestions, setSuggestions] = useState<SmartMatchSuggestion[]>([]);
  const [myRequests, setMyRequests] = useState<ContactRequestItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Payment form
  const [selectedPkgId, setSelectedPkgId] = useState('');
  const [targetBkash, setTargetBkash] = useState(settings.bkashNumber);
  const [trxId, setTrxId] = useState('');
  const [senderNumber, setSenderNumber] = useState(user.phone || '');
  const [payMsg, setPayMsg] = useState('');
  const [payErr, setPayErr] = useState('');

  // Smart matching request state
  const [reqTargetCode, setReqTargetCode] = useState('');
  const [reqMsg, setReqMsg] = useState('');
  const [matchFeedback, setMatchFeedback] = useState('');
  const [draftingIntro, setDraftingIntro] = useState(false);

  // Support form
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [supportMsg, setSupportMsg] = useState('');
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  // Settings form
  const [privacy, setPrivacy] = useState(user.privacySettings);
  const [mfaEnabled, setMfaEnabled] = useState(user.mfaEnabled);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [settingsMsg, setSettingsMsg] = useState('');
  const [settingsErr, setSettingsErr] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [bioRes, payRes, notifRes, supRes, sessRes, matchRes, reqRes] = await Promise.all([
        apiRequest<{ biodata: BiodataItem | null; documents: DocumentItem[] }>('/api/biodata/me'),
        apiRequest<{ payments: PaymentItem[]; packages?: ServicePackageItem[]; bkashNumber: string; secondaryBkashNumber?: string }>('/api/payments/me'),
        apiRequest<{ notifications: NotificationItem[] }>('/api/notifications/me'),
        apiRequest<{ tickets: SupportTicketItem[] }>('/api/support/me'),
        apiRequest<{ sessions: SessionItem[] }>('/api/auth/sessions'),
        apiRequest<{ suggestions: SmartMatchSuggestion[] }>('/api/matching/suggestions'),
        apiRequest<{ requests: ContactRequestItem[] }>('/api/matching/my-requests'),
      ]);
      setBiodata(bioRes.biodata);
      setDocuments(bioRes.documents);
      setPayments(payRes.payments);
      const pkgs = payRes.packages || [];
      setPackages(pkgs);
      if (!selectedPkgId && pkgs.length > 0) setSelectedPkgId(pkgs[0].id);
      setNotifications(notifRes.notifications);
      setTickets(supRes.tickets);
      setSessions(sessRes.sessions);
      setSuggestions(matchRes.suggestions);
      setMyRequests(reqRes.requests);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const selectedPkg = packages.find((p) => p.id === selectedPkgId) || null;
  const vipDaysLeft =
    user.vipStatus === 'active' && user.vipExpiresAt
      ? Math.max(0, Math.ceil((new Date(user.vipExpiresAt).getTime() - Date.now()) / 86400000))
      : 0;

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayErr('');
    setPayMsg('');
    try {
      await apiRequest('/api/payments/submit', {
        method: 'POST',
        body: JSON.stringify({
          transactionId: trxId,
          senderNumber,
          packageId: selectedPkg?.id,
          bkashTargetNumber: targetBkash,
        }),
      });
      setTrxId('');
      setPayMsg(
        bn
          ? 'পেমেন্ট তথ্য জমা হয়েছে! মালিক যাচাই করার সাথে সাথে আপনার নির্বাচিত সেবা সক্রিয় হবে।'
          : 'Payment submitted! Service activates strictly after the Owner verifies your TrxID.'
      );
      loadAll();
    } catch (err) {
      setPayErr(err instanceof Error ? err.message : 'Submission failed');
    }
  };

  const handleDraftIntro = async (code: string) => {
    setDraftingIntro(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/ai/draft-introduction', {
        method: 'POST',
        body: JSON.stringify({
          language,
          context: `Respectful introduction request to anonymized profile ${code} through SYLHETI GHOTOK.`,
        }),
      });
      if (res.message) setReqMsg(res.message);
    } catch {
      setMatchFeedback(bn ? 'এআই বার্তা তৈরি করা যায়নি।' : 'AI message unavailable.');
    } finally {
      setDraftingIntro(false);
    }
  };

  const handleSendContactRequest = async (code: string) => {
    setMatchFeedback('');
    try {
      await apiRequest('/api/matching/contact-request', {
        method: 'POST',
        body: JSON.stringify({ targetProfileCode: code, message: reqMsg }),
      });
      setReqTargetCode('');
      setReqMsg('');
      setMatchFeedback(
        bn
          ? `প্রোফাইল ${code}-এর সাথে যোগাযোগের অনুরোধ মালিকের অনুমোদনের জন্য পাঠানো হয়েছে।`
          : `Introduction request for ${code} sent to Owner for mutual consent.`
      );
      loadAll();
    } catch (err) {
      setMatchFeedback(err instanceof Error ? err.message : 'Request failed');
    }
  };

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSupportMsg('');
    try {
      await apiRequest('/api/public/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: user.fullName,
          phone: user.phone,
          subject: ticketSubject,
          message: ticketMessage,
        }),
      });
      setTicketSubject('');
      setTicketMessage('');
      setSupportMsg(bn ? 'আপনার বার্তা সাপোর্ট টিমে পাঠানো হয়েছে।' : 'Message sent to customer support.');
      loadAll();
    } catch (err) {
      setSupportMsg(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleTicketReply = async (ticketId: string) => {
    const text = (replyText[ticketId] || '').trim();
    if (!text) return;
    await apiRequest(`/api/support/tickets/${ticketId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
    setReplyText((prev) => ({ ...prev, [ticketId]: '' }));
    loadAll();
  };

  const handleSavePrivacy = async () => {
    setSettingsErr('');
    setSettingsMsg('');
    try {
      const res = await apiRequest<{ user: AuthUser }>('/api/auth/settings', {
        method: 'PATCH',
        body: JSON.stringify({ privacySettings: privacy, mfaEnabled }),
      });
      onUserUpdated(res.user);
      setSettingsMsg(bn ? 'গোপনীয়তা ও নিরাপত্তা সেটিংস সংরক্ষিত হয়েছে।' : 'Privacy & security settings saved.');
    } catch (err) {
      setSettingsErr(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsErr('');
    setSettingsMsg('');
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setSettingsMsg(bn ? 'পাসওয়ার্ড পরিবর্তন সফল হয়েছে।' : 'Password updated.');
    } catch (err) {
      setSettingsErr(err instanceof Error ? err.message : 'Password change failed');
    }
  };

  const handleRequestDeletion = async () => {
    if (!window.confirm(bn ? 'আপনি কি নিশ্চিতভাবে অ্যাকাউন্ট মুছে ফেলার অনুরোধ পাঠাতে চান?' : 'Send an account deletion request?')) {
      return;
    }
    const res = await apiRequest<{ user: AuthUser }>('/api/account/request-deletion', { method: 'POST' });
    onUserUpdated(res.user);
    setSettingsMsg(bn ? 'অ্যাকাউন্ট মুছে ফেলার অনুরোধ মালিকের কাছে পাঠানো হয়েছে।' : 'Deletion request sent.');
  };

  const handleRevokeSession = async (id: string) => {
    await apiRequest(`/api/auth/sessions/${id}`, { method: 'DELETE' });
    loadAll();
  };

  const navItems: { key: UserTab; label: string; icon: React.ReactNode }[] = [
    { key: 'overview', label: bn ? 'সারসংক্ষেপ' : 'Overview', icon: <CheckCircle2 className="w-4 h-4" /> },
    { key: 'biodata', label: bn ? 'বায়োডাটা' : 'My Biodata', icon: <FileText className="w-4 h-4" /> },
    { key: 'uploads', label: bn ? 'ছবি ও সিভি' : 'Photos & CV', icon: <UploadCloud className="w-4 h-4" /> },
    { key: 'matching', label: bn ? 'স্মার্ট ম্যাচিং' : 'Smart Matches', icon: <HeartHandshake className="w-4 h-4" /> },
    { key: 'vip', label: bn ? 'প্যাকেজ ও বিকাশ' : 'Packages & bKash', icon: <Crown className="w-4 h-4" /> },
    {
      key: 'notifications',
      label: bn ? `নোটিফিকেশন${unreadCount ? ` (${unreadCount})` : ''}` : `Alerts${unreadCount ? ` (${unreadCount})` : ''}`,
      icon: <Bell className="w-4 h-4" />,
    },
    { key: 'ai', label: bn ? 'এআই সহকারী' : 'AI Assistant', icon: <Bot className="w-4 h-4" /> },
    { key: 'support', label: bn ? 'সাপোর্ট' : 'Support', icon: <MessageSquare className="w-4 h-4" /> },
    { key: 'settings', label: bn ? 'নিরাপত্তা ও সেটিংস' : 'Privacy & Devices', icon: <Shield className="w-4 h-4" /> },
  ];

  const bkashOptions = [settings.bkashNumber, settings.secondaryBkashNumber].filter((x): x is string => Boolean(x));

  return (
    <div className="min-h-screen bg-wedding-ivory">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#C4932E]/35 mb-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onBackHome}
              className="p-2.5 rounded-lg border border-[#C4932E]/40 bg-white hover:bg-[#9E1B32] hover:text-white transition-colors cursor-pointer"
              aria-label="Back to homepage"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-[#9E1B32] truncate">{user.fullName}</h1>
              <p className="text-xs sm:text-sm text-[#5C4B4F] tabular-nums">
                {user.phone} ·{' '}
                {user.vipStatus === 'active'
                  ? bn
                    ? `ভিআইপি সক্রিয় (${vipDaysLeft} দিন বাকি)`
                    : `VIP Active (${vipDaysLeft}d left)`
                  : bn
                  ? 'ফ্রি সদস্য'
                  : 'Free Member'}
                {biodata ? ` · ${biodata.profileCode}` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`tel:${settings.contactPhone}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#9E1B32] text-white text-xs sm:text-sm font-semibold whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5" />
              {settings.contactPhone}
            </a>
            <button
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#9E1B32]/40 text-[#9E1B32] hover:bg-[#9E1B32] hover:text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              {bn ? 'লগআউট' : 'Logout'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[248px_1fr] gap-6">
          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
            {navItems.map((item) => (
              <button
                key={item.key}
                onClick={() => setTab(item.key)}
                className={`flex items-center gap-2.5 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer text-left ${
                  tab === item.key
                    ? 'bg-[#9E1B32] text-white'
                    : 'bg-white text-[#1F1517] border border-[#C4932E]/30 hover:border-[#9E1B32]/50'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="min-w-0 bg-white rounded-2xl border border-[#C4932E]/35 p-5 sm:p-7 shadow-sm">
            {loading && tab === 'overview' && (
              <p className="text-sm text-[#5C4B4F] py-10 text-center">{bn ? 'তথ্য লোড হচ্ছে...' : 'Loading...'}</p>
            )}

            {/* OVERVIEW */}
            {!loading && tab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="rounded-xl bg-[#FDFBF8] border border-[#C4932E]/30 p-4">
                    <p className="text-xs text-[#5C4B4F]">{bn ? 'বায়োডাটা সম্পূর্ণ' : 'Biodata Complete'}</p>
                    <p className="text-2xl font-bold text-[#9E1B32] mt-1 tabular-nums">{biodata ? `${biodata.completionPct}%` : '0%'}</p>
                  </div>
                  <div className="rounded-xl bg-[#FDFBF8] border border-[#C4932E]/30 p-4">
                    <p className="text-xs text-[#5C4B4F]">{bn ? 'আবেদনের অবস্থা' : 'Application Status'}</p>
                    <p className="text-sm font-bold text-[#7C1427] mt-2">
                      {biodata ? statusLabel(biodata.status, language) : bn ? 'জমা হয়নি' : 'Not Submitted'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FDFBF8] border border-[#C4932E]/30 p-4">
                    <p className="text-xs text-[#5C4B4F]">{bn ? 'আপলোডকৃত ফাইল' : 'Uploaded Files'}</p>
                    <p className="text-2xl font-bold text-[#9E1B32] mt-1 tabular-nums">{documents.length}</p>
                  </div>
                  <div className="rounded-xl bg-[#FDFBF8] border border-[#C4932E]/30 p-4">
                    <p className="text-xs text-[#5C4B4F]">{bn ? 'সদস্যপদ' : 'Membership'}</p>
                    <p className="text-sm font-bold text-[#9E1B32] mt-2">
                      {user.vipStatus === 'active' ? (bn ? `ভিআইপি (${vipDaysLeft} দিন)` : `VIP (${vipDaysLeft}d)`) : bn ? 'ফ্রি সদস্য' : 'Free Member'}
                    </p>
                  </div>
                </div>

                {user.vipStatus === 'active' && user.vipExpiresAt && (
                  <div className="rounded-xl bg-[#FBF6E9] border border-[#C4932E]/45 p-4 text-sm text-[#1F1517] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Calendar className="w-5 h-5 text-[#9E1B32]" />
                      <span>
                        {bn ? 'ভিআইপি মেয়াদ শেষ হবে:' : 'VIP Expires:'}{' '}
                        <strong className="font-mono">{new Date(user.vipExpiresAt).toLocaleDateString()}</strong> ({vipDaysLeft}{' '}
                        {bn ? 'দিন বাকি' : 'days left'})
                      </span>
                    </div>
                    <button onClick={() => setTab('vip')} className="px-4 py-1.5 rounded-lg bg-[#9E1B32] text-white text-xs font-semibold cursor-pointer">
                      {bn ? 'নবায়ন / প্যাকেজ দেখুন' : 'Renew / View Packages'}
                    </button>
                  </div>
                )}

                <div className="rounded-xl bg-[#FDFBF8] border border-[#C4932E]/30 p-4 text-sm text-[#1F1517] space-y-1">
                  <p className="font-bold text-[#9E1B32]">{bn ? 'সেবার সময়সূচি (বাংলাদেশ সময়):' : 'Service Hours (Bangladesh Time):'}</p>
                  <p className="tabular-nums">
                    {bn ? `নিয়মিত সেবা: ${serviceStatus.regularWindowLabel}` : `Regular: ${serviceStatus.regularWindowLabel}`} ·{' '}
                    <strong>{serviceStatus.regularOpen ? (bn ? 'এখন খোলা' : 'Open Now') : bn ? 'এখন বন্ধ' : 'Closed'}</strong>
                  </p>
                  <p className="tabular-nums">
                    {bn ? `ভিআইপি সেবা: ${serviceStatus.vipWindowLabel}` : `VIP: ${serviceStatus.vipWindowLabel}`} ·{' '}
                    <strong>{serviceStatus.vipOpen ? (bn ? 'এখন খোলা' : 'Open Now') : bn ? 'এখন বন্ধ' : 'Closed'}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button onClick={() => setTab('biodata')} className="px-5 py-2.5 rounded-lg bg-[#9E1B32] hover:bg-[#7C1427] text-white text-sm font-semibold cursor-pointer">
                    {biodata ? (bn ? 'বায়োডাটা সম্পাদনা' : 'Edit Biodata') : bn ? 'বায়োডাটা জমা দিন' : 'Submit Biodata'}
                  </button>
                  <button onClick={() => setTab('matching')} className="px-5 py-2.5 rounded-lg bg-[#FBF6E9] border border-[#C4932E] text-[#7C1427] text-sm font-semibold cursor-pointer">
                    {bn ? 'স্মার্ট ম্যাচ দেখুন' : 'View Smart Matches'}
                  </button>
                  <button onClick={() => setTab('uploads')} className="px-5 py-2.5 rounded-lg border border-[#9E1B32]/40 text-[#9E1B32] text-sm font-semibold cursor-pointer">
                    {bn ? 'ছবি ও সিভি আপলোড' : 'Upload Photo & CV'}
                  </button>
                </div>
              </div>
            )}

            {/* BIODATA */}
            {tab === 'biodata' && (
              <BiodataForm
                user={user}
                existing={biodata}
                language={language}
                onSaved={(b) => {
                  setBiodata(b);
                  loadAll();
                }}
                onDeleted={() => {
                  setBiodata(null);
                  loadAll();
                }}
              />
            )}

            {/* UPLOADS */}
            {tab === 'uploads' && <DocumentUploader documents={documents} language={language} onChanged={loadAll} />}

            {/* SMART MATCHING (STRICTLY ANONYMIZED) */}
            {tab === 'matching' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-bold text-[#9E1B32]">{bn ? 'স্মার্ট ম্যাচিং প্রস্তাব (গোপনীয়তা সুরক্ষিত)' : 'Smart Match Suggestions (Privacy-Protected)'}</h3>
                  <p className="text-sm text-[#5C4B4F] mt-1">
                    {bn
                      ? 'এখানে কারও নাম, ফোন নম্বর, ছবি বা ঠিকানা প্রকাশ করা হয় না। পছন্দ হলে যোগাযোগের অনুরোধ পাঠান — মালিক উভয় পক্ষের সম্মতি যাচাই করবেন।'
                      : 'No names, phone numbers, photos, or addresses are ever exposed publicly. Request an introduction and the Owner verifies mutual consent.'}
                  </p>
                </div>

                {matchFeedback && (
                  <div className="rounded-lg bg-[#FBF6E9] border border-[#C4932E]/45 px-4 py-3 text-sm text-[#1F1517]">{matchFeedback}</div>
                )}

                {suggestions.length === 0 ? (
                  <div className="rounded-xl bg-[#FDFBF8] border border-[#C4932E]/30 p-8 text-center text-sm text-[#5C4B4F]">
                    {bn ? 'বর্তমানে অনুমোদিত ও ম্যাচের জন্য উন্মুক্ত কোনো প্রোফাইল নেই। আপনার বায়োডাটা সম্পূর্ণ করুন।' : 'No approved profiles available for matching right now.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {suggestions.map((s) => (
                      <div key={s.profileCode} className="rounded-xl bg-[#FDFBF8] border border-[#C4932E]/35 p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[#9E1B32] text-base">{s.profileCode}</span>
                          {s.promoted && (
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#7C1427] bg-[#FBF6E9] border border-[#C4932E]/60 px-2 py-0.5 rounded">
                              {bn ? 'প্রমোটেড' : 'Promoted'}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-[#1F1517] font-medium">
                          {s.gender === 'Female' ? (bn ? 'পাত্রী' : 'Bride') : bn ? 'পাত্র' : 'Groom'} · {s.age} {bn ? 'বছর' : 'yrs'} · {s.maritalStatus} · {s.religion}
                        </p>
                        <p className="text-sm text-[#5C4B4F]">
                          {s.educationLevel} · {s.occupation} · {s.district}
                        </p>
                        {s.matchReasons.length > 0 && (
                          <p className="text-xs text-[#9E1B32] font-medium">{s.matchReasons.join(' · ')}</p>
                        )}
                        <button
                          onClick={() => setReqTargetCode(s.profileCode)}
                          className="mt-1 px-4 py-2 rounded-lg bg-[#9E1B32] hover:bg-[#7C1427] text-white text-xs font-semibold cursor-pointer"
                        >
                          {bn ? 'যোগাযোগের অনুরোধ পাঠান' : 'Request Introduction'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {reqTargetCode && (
                  <div className="rounded-xl bg-white border-2 border-[#C4932E] p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-[#9E1B32]">
                        {bn ? `${reqTargetCode}-এর জন্য পরিচিতি বার্তা` : `Introduction Message for ${reqTargetCode}`}
                      </h4>
                      <button
                        type="button"
                        onClick={() => handleDraftIntro(reqTargetCode)}
                        disabled={draftingIntro}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FBF6E9] border border-[#C4932E]/60 text-xs font-semibold text-[#7C1427] cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {draftingIntro ? '...' : bn ? 'এআই দিয়ে লিখুন' : 'Draft with AI'}
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={reqMsg}
                      onChange={(e) => setReqMsg(e.target.value)}
                      placeholder={bn ? 'পরিবার ও অভিভাবক সংক্রান্ত ভদ্র পরিচিতি লিখুন...' : 'Write a polite family introduction...'}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 text-[15px]"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleSendContactRequest(reqTargetCode)}
                        className="px-5 py-2 rounded-lg bg-[#9E1B32] text-white text-sm font-semibold cursor-pointer"
                      >
                        {bn ? 'মালিকের কাছে অনুরোধ পাঠান' : 'Send Request to Owner'}
                      </button>
                      <button onClick={() => setReqTargetCode('')} className="px-4 py-2 rounded-lg border border-[#C4932E]/40 text-sm cursor-pointer">
                        {bn ? 'বাতিল' : 'Cancel'}
                      </button>
                    </div>
                  </div>
                )}

                {myRequests.length > 0 && (
                  <div className="pt-4 border-t border-[#C4932E]/25 space-y-2">
                    <h4 className="font-bold text-[#9E1B32] text-sm">{bn ? 'আমার পাঠানো অনুরোধসমূহ' : 'My Introduction Requests'}</h4>
                    {myRequests.map((r) => (
                      <div key={r.id} className="rounded-lg bg-[#FDFBF8] border border-[#C4932E]/25 px-4 py-3 text-sm flex flex-wrap justify-between gap-2">
                        <span className="font-mono font-bold text-[#9E1B32]">{r.targetProfileCode}</span>
                        <span className="font-semibold text-[#7C1427]">{r.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* PACKAGES, VIP & DUAL BKASH */}
            {tab === 'vip' && (
              <div className="space-y-6">
                <div className="rounded-xl bg-islamic-crimson text-white p-6 border border-[#E4C16D]/50">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#E4C16D]">{bn ? 'অফিশিয়াল সেবা ও পেমেন্ট' : 'Official Packages & Payment'}</p>
                      <h3 className="text-2xl font-bold mt-1" style={{ fontFamily: 'var(--font-display)' }}>
                        {selectedPkg ? (bn ? selectedPkg.nameBn : selectedPkg.nameEn) : bn ? 'ভিআইপি মেম্বারশিপ' : 'VIP Membership'} — BDT{' '}
                        {selectedPkg ? selectedPkg.priceBdt : settings.vipFee}
                      </h3>
                      <p className="text-sm text-white/90 mt-1">
                        {bn
                          ? 'প্যাকেজ নির্বাচন করে নিচের অফিশিয়াল বিকাশ নম্বরে Send Money করুন এবং TrxID জমা দিন।'
                          : 'Choose a package, Send Money to an official bKash number below, and submit your TrxID.'}
                      </p>
                      <p className="text-xs text-[#E4C16D] mt-2">
                        {bn
                          ? 'বিঃদ্রঃ মালিক TrxID যাচাই করার পরেই সেবা সক্রিয় হবে। কোনো বিবাহের নিশ্চয়তা প্রদান করা হয় না।'
                          : 'Note: Services activate strictly after manual TrxID verification. Marriage is never guaranteed.'}
                      </p>
                    </div>
                    <div className="bg-white/12 rounded-xl p-4 border border-[#E4C16D]/45 text-center space-y-1.5">
                      <p className="text-xs text-[#E4C16D]">{bn ? 'অফিশিয়াল বিকাশ (Send Money)' : 'Official bKash Number(s)'}</p>
                      {bkashOptions.map((num, idx) => (
                        <p key={num} className="text-xl font-mono font-bold tracking-wide tabular-nums">
                          {num} {bkashOptions.length > 1 ? `(${idx === 0 ? 'Primary' : 'Backup'})` : ''}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Package Picker */}
                {packages.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {packages.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPkgId(p.id)}
                        className={`text-left rounded-xl p-4 border transition-colors cursor-pointer ${
                          selectedPkgId === p.id
                            ? 'bg-[#F9EFF1] border-[#9E1B32] ring-1 ring-[#9E1B32]/30'
                            : 'bg-[#FDFBF8] border-[#C4932E]/35 hover:border-[#9E1B32]/50'
                        }`}
                      >
                        <p className="font-bold text-[#9E1B32] text-sm">{bn ? p.nameBn : p.nameEn}</p>
                        <p className="text-xl font-bold font-mono text-[#1F1517] mt-1 tabular-nums">
                          ৳{p.priceBdt} <span className="text-xs font-sans font-normal text-[#5C4B4F]">/ {p.durationDays} {bn ? 'দিন' : 'days'}</span>
                        </p>
                        <p className="text-xs text-[#5C4B4F] mt-1.5">{bn ? p.descriptionBn : p.descriptionEn}</p>
                      </button>
                    ))}
                  </div>
                )}

                {payErr && <div className="rounded-lg bg-[#9E1B32]/8 border border-[#9E1B32]/30 px-4 py-3 text-sm text-[#7C1427]">{payErr}</div>}
                {payMsg && <div className="rounded-lg bg-[#FBF6E9] border border-[#C4932E]/45 px-4 py-3 text-sm text-[#1F1517]">{payMsg}</div>}

                <form onSubmit={handlePaymentSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                  {bkashOptions.length > 1 && (
                    <div>
                      <label className="block text-sm font-semibold mb-1">{bn ? 'কোন নম্বরে পাঠিয়েছেন?' : 'Target bKash'}</label>
                      <select
                        value={targetBkash}
                        onChange={(e) => setTargetBkash(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white font-mono text-sm"
                      >
                        {bkashOptions.map((num) => (
                          <option key={num} value={num}>{num}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="block text-sm font-semibold mb-1">{bn ? 'বিকাশ সেন্ডার নম্বর' : 'Sender Number'}</label>
                    <input
                      required
                      value={senderNumber}
                      onChange={(e) => setSenderNumber(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold mb-1">{bn ? 'ট্রানজেকশন আইডি (TrxID)' : 'bKash TrxID'}</label>
                    <input
                      required
                      value={trxId}
                      onChange={(e) => setTrxId(e.target.value)}
                      placeholder="e.g. BL78K9M2QP"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white font-mono uppercase text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="py-2.5 px-5 rounded-lg bg-[#9E1B32] hover:bg-[#7C1427] text-white font-semibold cursor-pointer text-sm"
                  >
                    {bn ? `BDT ${selectedPkg ? selectedPkg.priceBdt : settings.vipFee} জমা দিন` : `Submit BDT ${selectedPkg ? selectedPkg.priceBdt : settings.vipFee}`}
                  </button>
                </form>

                {/* Payment History */}
                <div className="space-y-3 pt-4 border-t border-[#C4932E]/25">
                  <h4 className="text-sm font-bold text-[#9E1B32]">{bn ? 'পেমেন্ট ইতিহাস ও রসিদ' : 'Payment History & Receipts'}</h4>
                  {payments.length === 0 ? (
                    <p className="text-sm text-[#5C4B4F]">{bn ? 'এখনো কোনো পেমেন্ট জমা দেওয়া হয়নি।' : 'No payments submitted yet.'}</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm border-collapse">
                        <thead>
                          <tr className="border-b border-[#C4932E]/30 text-left text-xs text-[#5C4B4F]">
                            <th className="py-2 pr-3">{bn ? 'রসিদ' : 'Receipt'}</th>
                            <th className="py-2 pr-3">{bn ? 'প্যাকেজ' : 'Package'}</th>
                            <th className="py-2 pr-3">TrxID</th>
                            <th className="py-2 pr-3 text-right">{bn ? 'টাকা' : 'Amount'}</th>
                            <th className="py-2 pr-3">{bn ? 'অবস্থা' : 'Status'}</th>
                            <th className="py-2">{bn ? 'প্রিন্ট' : 'Print'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#C4932E]/20 tabular-nums">
                          {payments.map((p) => (
                            <tr key={p.id}>
                              <td className="py-2.5 pr-3 font-mono text-xs">{p.receiptCode}</td>
                              <td className="py-2.5 pr-3 text-xs">{p.packageName || 'VIP'}</td>
                              <td className="py-2.5 pr-3 font-mono text-xs">{p.transactionId}</td>
                              <td className="py-2.5 pr-3 text-right font-mono">৳{p.amount}</td>
                              <td className="py-2.5 pr-3">
                                <span
                                  className={`font-semibold text-xs ${
                                    p.status === 'Approved' ? 'text-[#166534]' : p.status === 'Rejected' ? 'text-[#9E1B32]' : 'text-[#A97B1E]'
                                  }`}
                                >
                                  {p.status}
                                </span>
                              </td>
                              <td className="py-2.5">
                                <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 text-xs text-[#9E1B32] hover:underline cursor-pointer">
                                  <Printer className="w-3.5 h-3.5" />
                                  {bn ? 'প্রিন্ট' : 'Print'}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* NOTIFICATIONS */}
            {tab === 'notifications' && (
              <div className="space-y-3">
                <h3 className="text-lg font-bold text-[#9E1B32]">{bn ? 'নোটিফিকেশন ও ঘোষণা' : 'Notifications & Announcements'}</h3>
                {notifications.length === 0 ? (
                  <p className="text-sm text-[#5C4B4F]">{bn ? 'কোনো নতুন নোটিফিকেশন নেই।' : 'No notifications yet.'}</p>
                ) : (
                  <div className="divide-y divide-[#C4932E]/25">
                    {notifications.map((n) => (
                      <div key={n.id} className="py-3.5 flex items-start justify-between gap-4">
                        <div>
                          <p className={`text-sm ${n.read ? 'font-medium text-[#1F1517]' : 'font-bold text-[#9E1B32]'}`}>
                            {bn ? n.titleBn : n.titleEn}
                          </p>
                          <p className="text-sm text-[#1F1517] mt-0.5">{bn ? n.messageBn : n.messageEn}</p>
                          <p className="text-xs text-[#5C4B4F] mt-1 tabular-nums">{new Date(n.createdAt).toLocaleString()}</p>
                        </div>
                        {!n.read && (
                          <button
                            onClick={async () => {
                              await apiRequest(`/api/notifications/${n.id}/read`, { method: 'POST' });
                              loadAll();
                            }}
                            className="text-xs text-[#9E1B32] hover:underline shrink-0 cursor-pointer font-semibold"
                          >
                            {bn ? 'পড়া হয়েছে' : 'Mark read'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* AI ASSISTANT */}
            {tab === 'ai' && <AiAssistantPanel language={language} embedded />}

            {/* SUPPORT */}
            {tab === 'support' && (
              <div className="space-y-6">
                <div className="flex flex-wrap gap-3">
                  <a href={`tel:${settings.contactPhone}`} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#9E1B32] text-white text-sm font-semibold">
                    <Phone className="w-4 h-4" />
                    {bn ? `কল করুন (${settings.contactPhone})` : `Call Now (${settings.contactPhone})`}
                  </a>
                  <a
                    href={`https://wa.me/88${settings.whatsappPhone.replace(/\D/g, '').replace(/^88/, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#166534] text-white text-sm font-semibold"
                  >
                    <MessageSquare className="w-4 h-4" />
                    {bn ? 'হোয়াটসঅ্যাপে চ্যাট' : 'WhatsApp Chat'}
                  </a>
                </div>
                {supportMsg && <p className="text-sm text-[#9E1B32] font-semibold">{supportMsg}</p>}
                <form onSubmit={handleSupportSubmit} className="space-y-3 border-b border-[#C4932E]/25 pb-6">
                  <h4 className="font-bold text-[#9E1B32]">{bn ? 'সাপোর্ট টিকেট পাঠান' : 'Send Support Message'}</h4>
                  <input required value={ticketSubject} onChange={(e) => setTicketSubject(e.target.value)} placeholder={bn ? 'বিষয়' : 'Subject'} className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 text-sm" />
                  <textarea required rows={3} value={ticketMessage} onChange={(e) => setTicketMessage(e.target.value)} placeholder={bn ? 'আপনার প্রশ্ন বা সমস্যার বিবরণ লিখুন...' : 'Describe your question...'} className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 text-sm" />
                  <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#9E1B32] text-white text-sm font-semibold cursor-pointer">
                    {bn ? 'বার্তা পাঠান' : 'Send Message'}
                  </button>
                </form>

                <div className="space-y-4">
                  {tickets.map((t) => (
                    <div key={t.id} className="rounded-xl border border-[#C4932E]/30 p-4 space-y-2.5">
                      <div className="flex justify-between gap-2">
                        <p className="font-bold text-sm text-[#9E1B32]">{t.subject}</p>
                        <span className="text-xs font-semibold text-[#7C1427]">{t.status}</span>
                      </div>
                      <p className="text-sm text-[#1F1517]">{t.message}</p>
                      {t.replies.map((r) => (
                        <div key={r.id} className="rounded-lg bg-[#FDFBF8] px-3 py-2 text-xs">
                          <span className="font-bold text-[#9E1B32]">{r.senderName}:</span> {r.text}
                        </div>
                      ))}
                      <div className="flex gap-2">
                        <input value={replyText[t.id] || ''} onChange={(e) => setReplyText((prev) => ({ ...prev, [t.id]: e.target.value }))} placeholder={bn ? 'উত্তর লিখুন...' : 'Reply...'} className="flex-1 px-3 py-1.5 rounded-lg border border-[#C4932E]/35 text-xs" />
                        <button type="button" onClick={() => handleTicketReply(t.id)} className="px-3 py-1.5 rounded-lg bg-[#9E1B32] text-white text-xs font-semibold cursor-pointer">
                          {bn ? 'পাঠান' : 'Reply'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* PRIVACY, SECURITY & DEVICES */}
            {tab === 'settings' && (
              <div className="space-y-8">
                {settingsErr && <div className="rounded-lg bg-[#9E1B32]/8 border border-[#9E1B32]/30 px-4 py-3 text-sm text-[#7C1427]">{settingsErr}</div>}
                {settingsMsg && <div className="rounded-lg bg-[#FBF6E9] border border-[#C4932E]/45 px-4 py-3 text-sm text-[#1F1517]">{settingsMsg}</div>}

                <div className="space-y-3">
                  <h4 className="font-bold text-[#9E1B32]">{bn ? 'গোপনীয়তা ও নিরাপত্তা নিয়ন্ত্রণ' : 'Privacy & MFA Controls'}</h4>
                  <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                    <input type="checkbox" checked={privacy.hidePhone} onChange={(e) => setPrivacy({ ...privacy, hidePhone: e.target.checked })} className="w-4 h-4 accent-[#9E1B32]" />
                    {bn ? 'অনুমোদন ছাড়া ফোন নম্বর সম্পূর্ণ গোপন রাখুন' : 'Keep phone number hidden unless consented'}
                  </label>
                  <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                    <input type="checkbox" checked={privacy.hidePhoto} onChange={(e) => setPrivacy({ ...privacy, hidePhoto: e.target.checked })} className="w-4 h-4 accent-[#9E1B32]" />
                    {bn ? 'ছবি অতিরিক্ত গোপনীয় রাখুন' : 'Restrict photograph visibility strictly to Owner'}
                  </label>
                  <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                    <input type="checkbox" checked={privacy.allowMatchSuggestions} onChange={(e) => setPrivacy({ ...privacy, allowMatchSuggestions: e.target.checked })} className="w-4 h-4 accent-[#9E1B32]" />
                    {bn ? 'নাম-পরিচয় গোপন রেখে অনুমোদিত স্মার্ট ম্যাচিং-এ দেখান' : 'Allow anonymized smart matching after Owner approval'}
                  </label>
                  <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                    <input type="checkbox" checked={mfaEnabled} onChange={(e) => setMfaEnabled(e.target.checked)} className="w-4 h-4 accent-[#9E1B32]" />
                    {bn ? 'নতুন ডিভাইস লগইনে ৬-অঙ্কের OTP (মাল্টি-ফ্যাক্টর) চালু রাখুন' : 'Require 6-digit OTP on new devices'}
                  </label>
                  <button onClick={handleSavePrivacy} className="px-5 py-2 rounded-lg bg-[#9E1B32] text-white text-sm font-semibold cursor-pointer">
                    {bn ? 'সেটিংস সংরক্ষণ করুন' : 'Save Settings'}
                  </button>
                </div>

                <form onSubmit={handleChangePassword} className="space-y-3 pt-5 border-t border-[#C4932E]/25 max-w-md">
                  <h4 className="font-bold text-[#9E1B32]">{bn ? 'পাসওয়ার্ড পরিবর্তন' : 'Change Password'}</h4>
                  <input type="password" required placeholder={bn ? 'বর্তমান পাসওয়ার্ড' : 'Current password'} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full px-3.5 py-2 rounded-lg border border-[#C4932E]/40 text-sm" />
                  <input type="password" required minLength={8} placeholder={bn ? 'নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)' : 'New password'} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full px-3.5 py-2 rounded-lg border border-[#C4932E]/40 text-sm" />
                  <button type="submit" className="px-4 py-2 rounded-lg bg-[#9E1B32] text-white text-sm font-semibold cursor-pointer">
                    {bn ? 'পাসওয়ার্ড আপডেট' : 'Update Password'}
                  </button>
                </form>

                <div className="space-y-3 pt-5 border-t border-[#C4932E]/25">
                  <h4 className="font-bold text-[#9E1B32] flex items-center gap-2">
                    <Smartphone className="w-4 h-4" />
                    {bn ? 'সক্রিয় ডিভাইসসমূহ' : 'Active Signed-In Devices'}
                  </h4>
                  <div className="divide-y divide-[#C4932E]/20 border border-[#C4932E]/25 rounded-xl overflow-hidden">
                    {sessions.map((s) => (
                      <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                        <div>
                          <p className="font-semibold text-[#1F1517]">
                            {s.deviceLabel} {s.isCurrent ? `(${bn ? 'এই ডিভাইস' : 'Current'})` : ''}
                          </p>
                          <p className="text-xs text-[#5C4B4F] tabular-nums">
                            {s.ip} · {s.trusted ? (bn ? 'বিশ্বস্ত' : 'Trusted') : bn ? 'নতুন' : 'Unverified'} · {new Date(s.lastActiveAt).toLocaleString()}
                          </p>
                        </div>
                        {!s.isCurrent && (
                          <button onClick={() => handleRevokeSession(s.id)} className="text-xs text-[#9E1B32] hover:underline font-semibold cursor-pointer">
                            {bn ? 'রিমোট লগআউট' : 'Remote Logout'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-5 border-t border-[#C4932E]/25">
                  <button onClick={handleRequestDeletion} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#9E1B32]/40 text-[#9E1B32] hover:bg-[#9E1B32]/10 text-sm font-semibold cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                    {bn ? 'অ্যাকাউন্ট মুছে ফেলার অনুরোধ জানান' : 'Request Account Deletion'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
