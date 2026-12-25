import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  FileText,
  Users,
  HeartHandshake,
  CreditCard,
  ShieldCheck,
  Bell,
  MessageSquare,
  ClipboardList,
  Smartphone,
  Settings,
  Download,
  Upload,
  LogOut,
  ArrowLeft,
  Eye,
  CheckCircle2,
  X,
  Package,
  Megaphone,
  FileEdit,
  Trash2,
} from 'lucide-react';
import { apiRequest, fetchAuthenticatedBlobUrl, getAuthToken } from '../lib/api';
import { roleLabel, statusLabel } from '../lib/i18n';
import type {
  AuditLogItem,
  AuthUser,
  BiodataItem,
  BiodataStatus,
  DocumentItem,
  EmployeeTaskItem,
  Language,
  LoginHistoryItem,
  MatchLinkItem,
  MatchRequestItem,
  PaymentItem,
  Permission,
  PlatformSettings,
  SessionItem,
  SupportTicketItem,
} from '../lib/types';
import { AdminStaffPanel } from './AdminStaffPanel';
import { AdminMonetizationCmsPanel } from './AdminMonetizationCmsPanel';

interface AdminDashboardProps {
  user: AuthUser;
  language: Language;
  onLogout: () => void;
  onBackHome: () => void;
  onSettingsUpdated: () => void;
}

type AdminTab =
  | 'overview'
  | 'biodatas'
  | 'matches'
  | 'contact_requests'
  | 'payments'
  | 'packages'
  | 'ads'
  | 'users'
  | 'staff'
  | 'tasks'
  | 'support'
  | 'notifications'
  | 'cms'
  | 'devices'
  | 'audit'
  | 'settings';

export function AdminDashboard({
  user,
  language,
  onLogout,
  onBackHome,
  onSettingsUpdated,
}: AdminDashboardProps) {
  const bn = language === 'bn';
  const isOwner = user.role === 'owner';
  const can = (p: Permission) => isOwner || user.permissions.includes(p);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<any>(null);
  const [biodatas, setBiodatas] = useState<BiodataItem[]>([]);
  const [matches, setMatches] = useState<MatchLinkItem[]>([]);
  const [matchRequests, setMatchRequests] = useState<MatchRequestItem[]>([]);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [usersList, setUsersList] = useState<AuthUser[]>([]);
  const [staffList, setStaffList] = useState<AuthUser[]>([]);
  const [tasks, setTasks] = useState<EmployeeTaskItem[]>([]);
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loginHistory, setLoginHistory] = useState<LoginHistoryItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [settingsForm, setSettingsForm] = useState<PlatformSettings | null>(null);

  // Filters & UI states
  const [bioSearch, setBioSearch] = useState('');
  const [bioGender, setBioGender] = useState('');
  const [bioStatus, setBioStatus] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [selectedBio, setSelectedBio] = useState<BiodataItem | null>(null);
  const [previewUrl, setPreviewUrl] = useState<{ name: string; mime: string; url: string } | null>(null);

  // Match creation
  const [pairBrideId, setPairBrideId] = useState('');
  const [pairGroomId, setPairGroomId] = useState('');
  const [pairNotes, setPairNotes] = useState('');

  // Task creation
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskAssignee, setTaskAssignee] = useState('');

  // Broadcast notification
  const [notifTitleBn, setNotifTitleBn] = useState('');
  const [notifMsgBn, setNotifMsgBn] = useState('');
  const [notifMsg, setNotifMsg] = useState('');

  // Feedback
  const [banner, setBanner] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [replyDraft, setReplyDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    return () => {
      if (previewUrl?.url) URL.revokeObjectURL(previewUrl.url);
    };
  }, [previewUrl]);

  const loadData = async () => {
    setErrorMsg('');
    try {
      const ov = await apiRequest('/api/admin/overview');
      setOverview(ov);

      const tasksRes = await apiRequest<{ tasks: EmployeeTaskItem[] }>('/api/admin/tasks');
      setTasks(tasksRes.tasks);

      const [sessRes, histRes] = await Promise.all([
        apiRequest<{ sessions: SessionItem[] }>('/api/auth/sessions'),
        apiRequest<{ history: LoginHistoryItem[] }>('/api/auth/login-history'),
      ]);
      setSessions(sessRes.sessions);
      setLoginHistory(histRes.history);

      if (can('biodata_review') || can('biodata_entry') || can('matchmaking_assist') || can('photo_verification') || can('cv_verification')) {
        const params = new URLSearchParams();
        if (bioSearch) params.set('q', bioSearch);
        if (bioGender) params.set('gender', bioGender);
        if (bioStatus) params.set('status', bioStatus);
        const bRes = await apiRequest<{ biodatas: BiodataItem[] }>(`/api/admin/biodatas?${params.toString()}`);
        setBiodatas(bRes.biodatas);
      }

      if (can('matchmaking_assist') || can('biodata_review')) {
        const mRes = await apiRequest<{ matches: MatchLinkItem[] }>('/api/admin/matches');
        setMatches(mRes.matches);
      }
      if (can('matchmaking_assist') || can('customer_service')) {
        const mrRes = await apiRequest<{ requests: MatchRequestItem[] }>('/api/admin/match-requests');
        setMatchRequests(mrRes.requests);
      }
      if (can('payment_checking')) {
        const pRes = await apiRequest<{ payments: PaymentItem[] }>('/api/admin/payments');
        setPayments(pRes.payments);
      }
      if (can('biodata_review') || can('vip_support') || can('user_assistance')) {
        const uRes = await apiRequest<{ users: AuthUser[] }>('/api/admin/users');
        setUsersList(uRes.users);
      }
      if (can('customer_service') || can('user_assistance')) {
        const sRes = await apiRequest<{ tickets: SupportTicketItem[] }>('/api/admin/support');
        setTickets(sRes.tickets);
      }
      if (isOwner) {
        const [stRes, aRes, setRes] = await Promise.all([
          apiRequest<{ staff: AuthUser[] }>('/api/admin/staff'),
          apiRequest<{ logs: AuditLogItem[] }>('/api/admin/audit-logs'),
          apiRequest<{ settings: PlatformSettings }>('/api/admin/settings'),
        ]);
        setStaffList(stRes.staff);
        setAuditLogs(aRes.logs);
        setSettingsForm(setRes.settings);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Load error');
    }
  };

  useEffect(() => {
    loadData();
  }, [tab]);

  const handleUpdateBioStatus = async (b: BiodataItem, status: BiodataStatus, notes?: string) => {
    await apiRequest(`/api/admin/biodatas/${b.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, matchmakingNotes: notes ?? b.matchmakingNotes }),
    });
    setBanner(`${b.profileCode} → ${status}`);
    loadData();
  };

  const handlePreviewPrivateDoc = async (doc: DocumentItem) => {
    try {
      const url = await fetchAuthenticatedBlobUrl(`/api/documents/${doc.id}/download`);
      setPreviewUrl({ name: doc.originalName, mime: doc.mimeType, url });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Cannot preview file');
    }
  };

  const handleVerifyDoc = async (doc: DocumentItem) => {
    await apiRequest(`/api/admin/documents/${doc.id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verified: !doc.verified }),
    });
    loadData();
  };

  const handlePaymentDecision = async (p: PaymentItem, decision: 'Approved' | 'Rejected') => {
    let reason = '';
    if (decision === 'Rejected') {
      reason = window.prompt(bn ? 'প্রত্যাখ্যানের কারণ লিখুন:' : 'Reason for rejection:') || '';
    }
    await apiRequest(`/api/admin/payments/${p.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: decision, rejectionReason: reason }),
    });
    setBanner(`${p.receiptCode} → ${decision}`);
    loadData();
  };

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pairBrideId || !pairGroomId) return;
    await apiRequest('/api/admin/matches', {
      method: 'POST',
      body: JSON.stringify({ brideBiodataId: pairBrideId, groomBiodataId: pairGroomId, notes: pairNotes }),
    });
    setPairBrideId('');
    setPairGroomId('');
    setPairNotes('');
    setBanner(bn ? 'নতুন ম্যাচ প্রস্তাব তৈরি হয়েছে।' : 'Match link created.');
    loadData();
  };

  const handleUpdateMatch = async (m: MatchLinkItem, patch: Record<string, unknown>) => {
    setErrorMsg('');
    try {
      await apiRequest(`/api/admin/matches/${m.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleDownloadCsv = async (type: string) => {
    const token = getAuthToken();
    const res = await fetch(`/api/admin/reports/csv?type=${type}`, {
      headers: {
        'X-Requested-With': 'SylhetiGotok',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: 'include',
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sylheti_gotok_${type}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleDownloadBackup = async () => {
    const token = getAuthToken();
    const res = await fetch('/api/admin/backup', {
      headers: {
        'X-Requested-With': 'SylhetiGotok',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: 'include',
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sylheti_gotok_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleRestoreBackup = async (file: File | undefined) => {
    if (!file) return;
    if (!window.confirm(bn ? 'ব্যাকআপ ফাইল থেকে সম্পূর্ণ ডাটাবেস রিস্টোর করবেন?' : 'Restore full database from backup JSON?')) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      await apiRequest('/api/admin/restore', { method: 'POST', body: JSON.stringify(json) });
      setBanner(bn ? 'ডাটাবেস সফলভাবে রিস্টোর হয়েছে।' : 'Database restored.');
      loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Restore failed');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    await apiRequest('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(settingsForm),
    });
    setBanner(bn ? 'প্ল্যাটফর্ম সেটিংস সংরক্ষিত হয়েছে।' : 'Platform settings saved.');
    onSettingsUpdated();
    loadData();
  };

  const navItems: { key: AdminTab; label: string; icon: React.ReactNode; show: boolean }[] = [
    { key: 'overview', label: bn ? 'ব্যবসায়িক ওভারভিউ' : 'Overview & Reports', icon: <BarChart3 className="w-4 h-4" />, show: true },
    {
      key: 'biodatas',
      label: bn ? 'বায়োডাটা রিভিউ' : 'Biodatas',
      icon: <FileText className="w-4 h-4" />,
      show: can('biodata_review') || can('biodata_entry') || can('photo_verification') || can('cv_verification') || can('matchmaking_assist'),
    },
    { key: 'matches', label: bn ? 'ম্যাচমেকিং ও সম্মতি' : 'Matchmaking', icon: <HeartHandshake className="w-4 h-4" />, show: can('matchmaking_assist') || can('biodata_review') },
    { key: 'contact_requests', label: bn ? 'পরিচিতি অনুরোধ' : 'Contact Requests', icon: <HeartHandshake className="w-4 h-4" />, show: can('matchmaking_assist') },
    { key: 'payments', label: bn ? 'বিকাশ পেমেন্ট' : 'Payments (bKash)', icon: <CreditCard className="w-4 h-4" />, show: can('payment_checking') },
    { key: 'packages', label: bn ? 'সেবা প্যাকেজ' : 'Packages', icon: <Package className="w-4 h-4" />, show: isOwner },
    { key: 'ads', label: bn ? 'স্পন্সর্ড বিজ্ঞাপন' : 'Sponsored Ads', icon: <Megaphone className="w-4 h-4" />, show: isOwner },
    { key: 'users', label: bn ? 'সদস্য ও ভিআইপি' : 'Users & VIP', icon: <Users className="w-4 h-4" />, show: can('biodata_review') || can('vip_support') || can('user_assistance') },
    { key: 'staff', label: bn ? 'ম্যানেজার ও কর্মী' : 'Staff & Roles', icon: <ShieldCheck className="w-4 h-4" />, show: isOwner },
    { key: 'tasks', label: bn ? 'কর্মী দায়িত্ব' : 'Tasks', icon: <ClipboardList className="w-4 h-4" />, show: true },
    { key: 'support', label: bn ? 'গ্রাহক সাপোর্ট' : 'Support Tickets', icon: <MessageSquare className="w-4 h-4" />, show: can('customer_service') || can('user_assistance') },
    { key: 'notifications', label: bn ? 'ঘোষণা পাঠান' : 'Announcements', icon: <Bell className="w-4 h-4" />, show: can('notification_management') },
    { key: 'cms', label: bn ? 'ওয়েবসাইট ও FAQ' : 'Website CMS', icon: <FileEdit className="w-4 h-4" />, show: isOwner },
    { key: 'devices', label: bn ? 'ডিভাইস ও লগইন' : 'Devices & MFA', icon: <Smartphone className="w-4 h-4" />, show: true },
    { key: 'audit', label: bn ? 'অডিট লগ' : 'Audit Logs', icon: <ShieldCheck className="w-4 h-4" />, show: isOwner },
    { key: 'settings', label: bn ? 'সেটিংস ও ব্যাকআপ' : 'Settings & Backup', icon: <Settings className="w-4 h-4" />, show: isOwner },
  ];

  const brides = biodatas.filter((b) => b.gender === 'Female');
  const grooms = biodatas.filter((b) => b.gender === 'Male');
  const comparedProfiles = biodatas.filter((b) => compareIds.includes(b.id));

  return (
    <div className="min-h-screen bg-wedding-ivory">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#C4932E]/40 mb-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onBackHome}
              className="p-2 rounded-lg bg-white border border-[#C4932E]/40 hover:bg-[#9E1B32] hover:text-white cursor-pointer"
              aria-label="Back to website"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-[#9E1B32] truncate" style={{ fontFamily: 'var(--font-display)' }}>
                SYLHETI GOTOK — {roleLabel(user.role, language)}
              </h1>
              <p className="text-xs text-[#1F1517]/70">{user.fullName} · {user.email || user.phone}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#9E1B32]/40 text-[#9E1B32] hover:bg-[#9E1B32] hover:text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            {bn ? 'লগআউট' : 'Logout'}
          </button>
        </div>

        {banner && (
          <div className="mb-4 rounded-lg bg-[#9E1B32]/10 border border-[#9E1B32]/25 px-4 py-2.5 text-sm text-[#9E1B32] flex justify-between">
            <span>{banner}</span>
            <button onClick={() => setBanner('')} className="cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
        )}
        {errorMsg && (
          <div className="mb-4 rounded-lg bg-[#9E1B32]/10 border border-[#9E1B32]/30 px-4 py-2.5 text-sm text-[#7C1427]">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6">
          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
            {navItems
              .filter((i) => i.show)
              .map((item) => (
                <button
                  key={item.key}
                  onClick={() => setTab(item.key)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer text-left transition-colors ${
                    tab === item.key
                      ? 'bg-[#9E1B32] text-[#FDFBF8]'
                      : 'bg-white/90 text-[#1F1517] border border-[#C4932E]/25 hover:border-[#9E1B32]/50'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
          </nav>

          <div className="min-w-0 bg-white rounded-2xl border border-[#C4932E]/35 p-5 sm:p-7 shadow-sm">
            {/* OVERVIEW & REPORTS */}
            {tab === 'overview' && overview && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
                  {[
                    { label: bn ? 'মোট সদস্য' : 'Total Users', val: overview.metrics.totalUsers },
                    { label: bn ? 'আজকের নিবন্ধন' : 'Today Reg.', val: overview.metrics.todayRegistrations },
                    { label: bn ? 'মোট বায়োডাটা' : 'Total Biodatas', val: overview.metrics.totalBiodatas ?? 0 },
                    { label: bn ? 'অপেক্ষমাণ রিভিউ' : 'Pending Review', val: overview.metrics.pendingBiodatas },
                    { label: bn ? 'অনুমোদিত বায়োডাটা' : 'Approved Bio', val: overview.metrics.approvedBiodatas },
                    { label: bn ? 'প্রত্যাখ্যাত বায়োডাটা' : 'Rejected Bio', val: overview.metrics.rejectedBiodatas ?? 0 },
                    { label: bn ? 'সক্রিয় ভিআইপি' : 'Active VIP', val: overview.metrics.activeVip ?? overview.metrics.totalVip },
                    { label: bn ? 'মেয়াদোত্তীর্ণ ভিআইপি' : 'Expired VIP', val: overview.metrics.expiredVip ?? 0 },
                    { label: bn ? 'মোট ভিআইপি (সকল)' : 'Total VIP Ever', val: overview.metrics.totalVipEver ?? overview.metrics.totalVip },
                    { label: bn ? 'সফল বিবাহ' : 'Completed', val: overview.metrics.completedMatches },
                    { label: bn ? 'পরিচিতি অনুরোধ' : 'Contact Req.', val: overview.metrics.pendingContactRequests ?? 0 },
                    ...(overview.metrics.monthlyRevenue !== undefined
                      ? [
                          { label: bn ? 'মোট পেমেন্ট রেকর্ড' : 'Total Payments', val: overview.metrics.totalPayments ?? 0 },
                          { label: bn ? 'চলতি মাসের আয়' : 'Monthly Rev.', val: `৳${overview.metrics.monthlyRevenue}` },
                          { label: bn ? 'মোট আয়' : 'Total Revenue', val: `৳${overview.metrics.totalRevenue ?? 0}` },
                          { label: bn ? 'অপেক্ষমাণ পেমেন্ট' : 'Pending Pay', val: overview.metrics.pendingPayments },
                        ]
                      : []),
                  ].map((kpi) => (
                    <div key={kpi.label} className="rounded-xl bg-[#FDFBF8] border border-[#C4932E]/35 p-3.5">
                      <p className="text-xs text-[#5C4B4F]">{kpi.label}</p>
                      <p className="text-xl font-bold text-[#9E1B32] mt-1 font-mono tabular-nums">{kpi.val}</p>
                    </div>
                  ))}
                </div>

                {overview.metrics.revenueByService && (
                  <div className="rounded-xl bg-[#FBF6E9]/60 border border-[#C4932E]/40 p-4">
                    <h4 className="text-sm font-bold text-[#9E1B32] mb-2.5">
                      {bn ? 'সেবাভিত্তিক আয় (Revenue by Service)' : 'Revenue by Service'}
                    </h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm tabular-nums">
                      <div><span className="text-[#5C4B4F] text-xs">{bn ? 'ভিআইপি:' : 'VIP:'}</span> <strong className="font-mono text-[#9E1B32]">৳{overview.metrics.revenueByService.vip || 0}</strong></div>
                      <div><span className="text-[#5C4B4F] text-xs">{bn ? 'প্রমোশন:' : 'Promotion:'}</span> <strong className="font-mono text-[#9E1B32]">৳{overview.metrics.revenueByService.promotion || 0}</strong></div>
                      <div><span className="text-[#5C4B4F] text-xs">{bn ? 'ম্যাচিং সহায়তা:' : 'Matching Assist:'}</span> <strong className="font-mono text-[#9E1B32]">৳{overview.metrics.revenueByService.matching_assist || 0}</strong></div>
                      <div><span className="text-[#5C4B4F] text-xs">{bn ? 'বিশেষ সেবা:' : 'Featured:'}</span> <strong className="font-mono text-[#9E1B32]">৳{overview.metrics.revenueByService.featured_service || 0}</strong></div>
                    </div>
                  </div>
                )}

                {/* 7-day SVG bar chart */}
                {Array.isArray(overview.dailyTrend) && (
                  <div className="rounded-xl border border-[#C4932E]/30 p-4">
                    <h4 className="text-sm font-bold text-[#9E1B32] mb-3">
                      {bn ? 'গত ৭ দিনের নিবন্ধন পরিসংখ্যান' : '7-Day Registration Trend'}
                    </h4>
                    <div className="flex items-end gap-3 h-32 pt-4">
                      {overview.dailyTrend.map((d: { date: string; count: number }) => {
                        const max = Math.max(1, ...overview.dailyTrend.map((x: { count: number }) => x.count));
                        const pct = Math.max(8, Math.round((d.count / max) * 100));
                        return (
                          <div key={d.date} className="flex-1 flex flex-col items-center gap-1.5">
                            <span className="text-xs font-mono text-[#9E1B32] tabular-nums">{d.count}</span>
                            <div className="w-full max-w-[36px] rounded-t-md bg-[#9E1B32]" style={{ height: `${pct}%` }} />
                            <span className="text-[11px] font-mono text-[#1F1517]/60 tabular-nums">{d.date}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {isOwner && (
                  <div className="flex flex-wrap gap-2.5 pt-2">
                    {(['biodatas', 'payments', 'users', 'audit'] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => handleDownloadCsv(t)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#9E1B32]/30 text-[#9E1B32] text-xs font-semibold hover:bg-[#9E1B32] hover:text-white transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {t.toUpperCase()} CSV
                      </button>
                    ))}
                  </div>
                )}

                {overview.staffPerformance?.length > 0 && (
                  <div className="pt-2">
                    <h4 className="text-sm font-bold text-[#9E1B32] mb-2">
                      {bn ? 'ম্যানেজার ও কর্মীর কাজের পরিসংখ্যান' : 'Staff Activity Summary'}
                    </h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm border-collapse">
                        <thead>
                          <tr className="border-b border-[#C4932E]/30 text-left text-xs text-[#1F1517]/65">
                            <th className="py-2 pr-3">{bn ? 'নাম' : 'Name'}</th>
                            <th className="py-2 pr-3">{bn ? 'পদবি' : 'Role'}</th>
                            <th className="py-2 pr-3 text-right">{bn ? 'মোট কার্যক্রম' : 'Audit Actions'}</th>
                            <th className="py-2 text-right">{bn ? 'সম্পন্ন কাজ' : 'Tasks Done'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#C4932E]/20 tabular-nums">
                          {overview.staffPerformance.map((s: any) => (
                            <tr key={s.id}>
                              <td className="py-2 pr-3 font-medium">{s.fullName}</td>
                              <td className="py-2 pr-3 text-xs">{roleLabel(s.role, language)}</td>
                              <td className="py-2 pr-3 text-right font-mono">{s.actionsCount}</td>
                              <td className="py-2 text-right font-mono">{s.tasksCompleted}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* BIODATA REVIEW */}
            {tab === 'biodatas' && (
              <div className="space-y-5">
                <div className="flex flex-wrap gap-3">
                  <input
                    value={bioSearch}
                    onChange={(e) => setBioSearch(e.target.value)}
                    placeholder={bn ? 'নাম, কোড, ফোন বা জেলা খুঁজুন...' : 'Search name, code, phone, district...'}
                    className="flex-1 min-w-[200px] px-3.5 py-2 rounded-lg border border-[#C4932E]/40 text-sm"
                  />
                  <select value={bioGender} onChange={(e) => setBioGender(e.target.value)} className="px-3 py-2 rounded-lg border border-[#C4932E]/40 text-sm bg-white">
                    <option value="">{bn ? 'সকল' : 'All Genders'}</option>
                    <option value="Female">{bn ? 'পাত্রী (Female)' : 'Bride (Female)'}</option>
                    <option value="Male">{bn ? 'পাত্র (Male)' : 'Groom (Male)'}</option>
                  </select>
                  <select value={bioStatus} onChange={(e) => setBioStatus(e.target.value)} className="px-3 py-2 rounded-lg border border-[#C4932E]/40 text-sm bg-white">
                    <option value="">{bn ? 'সকল অবস্থা' : 'All Statuses'}</option>
                    {['Pending', 'Under Review', 'Approved', 'Suitable Match Found', 'Family Introduction', 'Completed', 'Rejected'].map((st) => (
                      <option key={st} value={st}>{statusLabel(st, language)}</option>
                    ))}
                  </select>
                  <button onClick={loadData} className="px-4 py-2 rounded-lg bg-[#9E1B32] text-white text-sm font-semibold cursor-pointer">
                    {bn ? 'খুঁজুন' : 'Filter'}
                  </button>
                </div>

                {comparedProfiles.length >= 2 && (
                  <div className="rounded-xl bg-[#9E1B32]/5 border border-[#C4932E]/45 p-4 overflow-x-auto">
                    <div className="flex justify-between items-center mb-2">
                      <h4 className="text-sm font-bold text-[#9E1B32]">{bn ? 'তুলনামূলক পর্যালোচনা' : 'Compatibility Comparison'}</h4>
                      <button onClick={() => setCompareIds([])} className="text-xs text-[#9E1B32] hover:underline cursor-pointer">Clear</button>
                    </div>
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-[#C4932E]/30 text-left">
                          <th className="py-1.5 pr-3">Field</th>
                          {comparedProfiles.map((cp) => (
                            <th key={cp.id} className="py-1.5 pr-3 font-bold text-[#9E1B32]">{cp.profileCode} · {cp.fullName}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#C4932E]/15">
                        {(['age', 'gender', 'district', 'educationLevel', 'occupation', 'maritalStatus', 'prefDistrict'] as (keyof BiodataItem)[]).map((field) => (
                          <tr key={field}>
                            <td className="py-1.5 pr-3 font-medium text-[#1F1517]/70">{field}</td>
                            {comparedProfiles.map((cp) => (
                              <td key={cp.id} className="py-1.5 pr-3">{String(cp[field] ?? '')}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {biodatas.length === 0 ? (
                  <p className="text-sm text-[#1F1517]/65 py-10 text-center">
                    {bn ? 'এখনো কোনো বায়োডাটা জমা পড়েনি।' : 'No biodatas found matching your filter.'}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse">
                      <thead>
                        <tr className="border-b border-[#C4932E]/35 text-left text-xs text-[#1F1517]/70">
                          <th className="py-2 pr-2">Cmp</th>
                          <th className="py-2 pr-3">{bn ? 'কোড / নাম' : 'Code / Name'}</th>
                          <th className="py-2 pr-3">{bn ? 'তথ্য' : 'Details'}</th>
                          <th className="py-2 pr-3">{bn ? 'অবস্থা' : 'Status'}</th>
                          <th className="py-2">{bn ? 'দেখুন' : 'Inspect'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#C4932E]/20 tabular-nums">
                        {biodatas.map((b) => (
                          <tr key={b.id} className="hover:bg-[#FDFBF8]">
                            <td className="py-2.5 pr-2">
                              <input
                                type="checkbox"
                                checked={compareIds.includes(b.id)}
                                onChange={() =>
                                  setCompareIds((prev) =>
                                    prev.includes(b.id) ? prev.filter((x) => x !== b.id) : [...prev, b.id].slice(-3)
                                  )
                                }
                                className="accent-[#9E1B32]"
                              />
                            </td>
                            <td className="py-2.5 pr-3">
                              <p className="font-semibold text-[#9E1B32]">{b.fullName}</p>
                              <p className="text-xs font-mono text-[#1F1517]/65">{b.profileCode} · {b.vipStatus === 'active' ? 'VIP' : 'Free'}</p>
                            </td>
                            <td className="py-2.5 pr-3 text-xs">
                              {b.gender === 'Female' ? (bn ? 'পাত্রী' : 'Bride') : (bn ? 'পাত্র' : 'Groom')} · {b.age}y · {b.district}
                              <br />
                              {b.educationLevel} · {b.occupation}
                            </td>
                            <td className="py-2.5 pr-3">
                              <select
                                value={b.status}
                                onChange={(e) => handleUpdateBioStatus(b, e.target.value as BiodataStatus)}
                                className="px-2 py-1 rounded border border-[#C4932E]/40 bg-white text-xs"
                              >
                                {['Pending', 'Under Review', 'Approved', 'Suitable Match Found', 'Family Introduction', 'Completed', 'Rejected'].map((st) => (
                                  <option key={st} value={st}>{statusLabel(st, language)}</option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2.5">
                              <button
                                onClick={() => setSelectedBio(b)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#9E1B32] text-white text-xs cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                {bn ? 'বিস্তারিত' : 'View'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* MATCHMAKING */}
            {tab === 'matches' && (
              <div className="space-y-8">
                <form onSubmit={handleCreateMatch} className="rounded-xl bg-[#FDFBF8] border border-[#C4932E]/35 p-4 space-y-3">
                  <h4 className="font-bold text-[#9E1B32]">{bn ? 'নতুন পাত্র-পাত্রী ম্যাচ সংযুক্ত করুন' : 'Create Private Match Link'}</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select required value={pairBrideId} onChange={(e) => setPairBrideId(e.target.value)} className="px-3 py-2 rounded-lg border border-[#C4932E]/40 bg-white text-sm">
                      <option value="">{bn ? 'পাত্রী নির্বাচন করুন' : 'Select Bride'}</option>
                      {brides.map((b) => (
                        <option key={b.id} value={b.id}>{b.profileCode} — {b.fullName} ({b.age}y, {b.district})</option>
                      ))}
                    </select>
                    <select required value={pairGroomId} onChange={(e) => setPairGroomId(e.target.value)} className="px-3 py-2 rounded-lg border border-[#C4932E]/40 bg-white text-sm">
                      <option value="">{bn ? 'পাত্র নির্বাচন করুন' : 'Select Groom'}</option>
                      {grooms.map((g) => (
                        <option key={g.id} value={g.id}>{g.profileCode} — {g.fullName} ({g.age}y, {g.district})</option>
                      ))}
                    </select>
                  </div>
                  <input value={pairNotes} onChange={(e) => setPairNotes(e.target.value)} placeholder={bn ? 'ম্যাচমেকিং নোট...' : 'Matchmaking notes...'} className="w-full px-3 py-2 rounded-lg border border-[#C4932E]/40 bg-white text-sm" />
                  <button type="submit" className="px-4 py-2 rounded-lg bg-[#9E1B32] text-white text-sm font-semibold cursor-pointer">
                    {bn ? 'ম্যাচ তৈরি করুন' : 'Create Match Link'}
                  </button>
                </form>

                <div className="space-y-3">
                  {matches.map((m) => (
                    <div key={m.id} className="rounded-xl border border-[#C4932E]/30 p-4 space-y-3">
                      <div className="flex flex-wrap justify-between gap-2">
                        <p className="font-bold text-sm text-[#9E1B32]">
                          {m.bride?.profileCode || '?'} ({m.bride?.fullName}) ↔ {m.groom?.profileCode || '?'} ({m.groom?.fullName})
                        </p>
                        <select value={m.stage} onChange={(e) => handleUpdateMatch(m, { stage: e.target.value })} className="px-2 py-1 rounded border border-[#C4932E]/40 text-xs">
                          {['Suggested', 'Family Contacted', 'Bride Consent', 'Groom Consent', 'Introduction Arranged', 'Completed', 'Closed'].map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-wrap gap-4 text-xs">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input type="checkbox" checked={m.brideConsent} onChange={(e) => handleUpdateMatch(m, { brideConsent: e.target.checked })} className="accent-[#9E1B32]" />
                          {bn ? 'পাত্রীর পরিবারের সম্মতি' : 'Bride Consent'}
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input type="checkbox" checked={m.groomConsent} onChange={(e) => handleUpdateMatch(m, { groomConsent: e.target.checked })} className="accent-[#9E1B32]" />
                          {bn ? 'পাত্রের পরিবারের সম্মতি' : 'Groom Consent'}
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input type="checkbox" checked={m.sharedPhoneConsent} onChange={(e) => handleUpdateMatch(m, { sharedPhoneConsent: e.target.checked })} className="accent-[#9E1B32]" />
                          {bn ? 'ফোন নম্বর বিনিময় অনুমোদিত' : 'Authorized Phone Sharing'}
                        </label>
                      </div>
                    </div>
                  ))}
                </div>

                {matchRequests.length > 0 && (
                  <div className="pt-4 border-t border-[#C4932E]/25 space-y-2">
                    <h4 className="font-bold text-[#9E1B32] text-sm">{bn ? 'পাবলিক ম্যাচমেকিং অনুরোধসমূহ' : 'Incoming Matchmaking Requests'}</h4>
                    {matchRequests.map((r) => (
                      <div key={r.id} className="rounded-lg bg-[#FDFBF8] px-4 py-2.5 text-xs flex flex-wrap justify-between gap-2">
                        <div>
                          <strong>{r.requesterName}</strong> ({r.phone}) · Looking for {r.preferredGender} ({r.preferredAgeRange}, {r.preferredDistrict})
                          {r.notes ? <p className="text-[#1F1517]/70">{r.notes}</p> : null}
                        </div>
                        <select
                          value={r.status}
                          onChange={async (e) => {
                            await apiRequest(`/api/admin/match-requests/${r.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: e.target.value }),
                            });
                            loadData();
                          }}
                          className="px-2 py-1 rounded border border-[#C4932E]/35 bg-white"
                        >
                          <option value="New">New</option>
                          <option value="Reviewed">Reviewed</option>
                          <option value="Contacted">Contacted</option>
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* PAYMENTS */}
            {tab === 'payments' && (
              <div className="space-y-4">
                <h3 className="text-lg font-bold text-[#9E1B32]">{bn ? 'বিকাশ পেমেন্ট যাচাই তালিকা' : 'bKash Payment Verification Queue'}</h3>
                {payments.length === 0 ? (
                  <p className="text-sm text-[#5C4B4F]">{bn ? 'কোনো পেমেন্ট রেকর্ড নেই।' : 'No payments submitted yet.'}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse">
                      <thead>
                        <tr className="border-b border-[#C4932E]/30 text-left text-xs text-[#5C4B4F]">
                          <th className="py-2 pr-3">{bn ? 'সদস্য / প্যাকেজ' : 'Member / Package'}</th>
                          <th className="py-2 pr-3">TrxID / Sender</th>
                          <th className="py-2 pr-3 text-right">{bn ? 'টাকা' : 'Amount'}</th>
                          <th className="py-2 pr-3">{bn ? 'অবস্থা' : 'Status'}</th>
                          <th className="py-2">{bn ? 'সিদ্ধান্ত' : 'Action'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#C4932E]/20 tabular-nums">
                        {payments.map((p) => (
                          <tr key={p.id}>
                            <td className="py-2.5 pr-3">
                              <p className="font-semibold">{p.userName}</p>
                              <p className="text-xs font-mono text-[#5C4B4F]">{p.receiptCode} · {p.packageName || 'VIP'} · {p.userPhone}</p>
                            </td>
                            <td className="py-2.5 pr-3 font-mono text-xs">
                              {p.transactionId}
                              <br />
                              {p.senderNumber} → {p.bkashTargetNumber || p.bkashNumber}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-mono font-bold">BDT {p.amount}</td>
                            <td className="py-2.5 pr-3 font-semibold text-xs">{p.status}</td>
                            <td className="py-2.5">
                              {p.status === 'Pending' && (
                                <div className="flex gap-1.5">
                                  <button onClick={() => handlePaymentDecision(p, 'Approved')} className="px-2.5 py-1.5 rounded bg-[#9E1B32] text-white text-xs font-semibold cursor-pointer">
                                    {bn ? 'অনুমোদন ও সক্রিয়' : 'Approve'}
                                  </button>
                                  <button onClick={() => handlePaymentDecision(p, 'Rejected')} className="px-2.5 py-1.5 rounded border border-[#9E1B32]/40 text-[#9E1B32] text-xs font-semibold cursor-pointer">
                                    {bn ? 'প্রত্যাখ্যান' : 'Reject'}
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* MONETIZATION, ADS, CONTACT REQUESTS & CMS */}
            {(tab === 'packages' || tab === 'ads' || tab === 'contact_requests' || tab === 'cms') && (
              <AdminMonetizationCmsPanel mode={tab} language={language} onSettingsUpdated={onSettingsUpdated} />
            )}

            {/* USERS & VIP */}
            {tab === 'users' && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[#C4932E]/30 text-left text-xs text-[#1F1517]/70">
                      <th className="py-2 pr-3">{bn ? 'নাম / ফোন' : 'Name / Phone'}</th>
                      <th className="py-2 pr-3">{bn ? 'ভূমিকা' : 'Role'}</th>
                      <th className="py-2 pr-3">VIP</th>
                      <th className="py-2 pr-3">{bn ? 'অবস্থা' : 'Status'}</th>
                      {isOwner && <th className="py-2">{bn ? 'মালিক নিয়ন্ত্রণ' : 'Owner Control'}</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#C4932E]/20 tabular-nums">
                    {usersList.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-3">
                          <p className="font-semibold text-[#9E1B32]">{u.fullName}</p>
                          <p className="text-xs text-[#1F1517]/65">{u.phone} {u.email ? `· ${u.email}` : ''}</p>
                        </td>
                        <td className="py-2.5 pr-3 text-xs">{roleLabel(u.role, language)}</td>
                        <td className="py-2.5 pr-3 text-xs font-semibold">{u.vipStatus}</td>
                        <td className="py-2.5 pr-3 text-xs">{u.status}</td>
                        {isOwner && (
                          <td className="py-2.5">
                            {u.role !== 'owner' && (
                              <div className="flex flex-wrap gap-1.5">
                                <select
                                  value={u.vipStatus}
                                  onChange={async (e) => {
                                    await apiRequest(`/api/admin/users/${u.id}/vip`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ vipStatus: e.target.value }),
                                    });
                                    loadData();
                                  }}
                                  className="px-2 py-1 rounded border border-[#C4932E]/40 text-xs bg-white"
                                >
                                  <option value="free">Free</option>
                                  <option value="active">VIP Active</option>
                                  <option value="suspended">VIP Suspended</option>
                                  <option value="expired">VIP Expired</option>
                                </select>
                                <button
                                  onClick={async () => {
                                    await apiRequest(`/api/admin/users/${u.id}/status`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ status: u.status === 'suspended' ? 'active' : 'suspended' }),
                                    });
                                    loadData();
                                  }}
                                  className="px-2 py-1 rounded border border-[#C4932E]/40 text-xs cursor-pointer"
                                >
                                  {u.status === 'suspended' ? 'Activate' : 'Suspend'}
                                </button>
                                <button
                                  onClick={async () => {
                                    if (!window.confirm(`Delete ${u.fullName}?`)) return;
                                    await apiRequest(`/api/admin/users/${u.id}`, { method: 'DELETE' });
                                    loadData();
                                  }}
                                  className="px-2 py-1 rounded border border-[#9E1B32]/40 text-[#9E1B32] text-xs cursor-pointer"
                                >
                                  Delete
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* STAFF (OWNER ONLY) */}
            {tab === 'staff' && isOwner && (
              <AdminStaffPanel staff={staffList} language={language} onRefresh={loadData} />
            )}

            {/* TASKS */}
            {tab === 'tasks' && (
              <div className="space-y-6">
                {(isOwner || can('manage_tasks')) && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await apiRequest('/api/admin/tasks', {
                        method: 'POST',
                        body: JSON.stringify({ title: taskTitle, description: taskDesc, assignedTo: taskAssignee }),
                      });
                      setTaskTitle('');
                      setTaskDesc('');
                      loadData();
                    }}
                    className="rounded-xl bg-[#FDFBF8] border border-[#C4932E]/35 p-4 space-y-3"
                  >
                    <h4 className="font-bold text-[#9E1B32]">{bn ? 'কর্মীকে নতুন কাজ অর্পণ করুন' : 'Assign Staff Task'}</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input required placeholder={bn ? 'কাজের শিরোনাম' : 'Task title'} value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} className="px-3 py-2 rounded-lg border border-[#C4932E]/40 bg-white text-sm" />
                      <select required value={taskAssignee} onChange={(e) => setTaskAssignee(e.target.value)} className="px-3 py-2 rounded-lg border border-[#C4932E]/40 bg-white text-sm">
                        <option value="">{bn ? 'কর্মী নির্বাচন করুন' : 'Assign to...'}</option>
                        {staffList.map((s) => (
                          <option key={s.id} value={s.id}>{s.fullName} ({s.role})</option>
                        ))}
                      </select>
                    </div>
                    <input placeholder={bn ? 'বিবরণ' : 'Description'} value={taskDesc} onChange={(e) => setTaskDesc(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#C4932E]/40 bg-white text-sm" />
                    <button type="submit" className="px-4 py-2 rounded-lg bg-[#9E1B32] text-white text-sm font-semibold cursor-pointer">
                      {bn ? 'কাজ অর্পণ করুন' : 'Assign Task'}
                    </button>
                  </form>
                )}

                <div className="space-y-3">
                  {tasks.map((t) => (
                    <div key={t.id} className="rounded-xl border border-[#C4932E]/30 p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-bold text-sm text-[#9E1B32]">{t.title}</p>
                        <p className="text-xs text-[#1F1517]/70">{t.description}</p>
                      </div>
                      <select
                        value={t.status}
                        onChange={async (e) => {
                          await apiRequest(`/api/admin/tasks/${t.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: e.target.value }),
                          });
                          loadData();
                        }}
                        className="px-2.5 py-1.5 rounded border border-[#C4932E]/40 text-xs bg-white"
                      >
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SUPPORT */}
            {tab === 'support' && (
              <div className="space-y-4">
                {tickets.length === 0 ? (
                  <p className="text-sm text-[#1F1517]/65">{bn ? 'কোনো সাপোর্ট বার্তা নেই।' : 'No support tickets.'}</p>
                ) : (
                  tickets.map((t) => (
                    <div key={t.id} className="rounded-xl border border-[#C4932E]/30 p-4 space-y-2.5">
                      <div className="flex flex-wrap justify-between gap-2">
                        <div>
                          <p className="font-bold text-sm text-[#9E1B32]">{t.subject}</p>
                          <p className="text-xs text-[#1F1517]/65">{t.name} · {t.phone}</p>
                        </div>
                        <select
                          value={t.status}
                          onChange={async (e) => {
                            await apiRequest(`/api/admin/support/${t.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: e.target.value }),
                            });
                            loadData();
                          }}
                          className="px-2 py-1 rounded border border-[#C4932E]/40 text-xs bg-white"
                        >
                          <option value="Open">Open</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Resolved">Resolved</option>
                        </select>
                      </div>
                      <p className="text-sm text-[#1F1517]/90">{t.message}</p>
                      {t.replies.map((r) => (
                        <div key={r.id} className="rounded-lg bg-[#FDFBF8] px-3 py-2 text-xs">
                          <strong>{r.senderName} ({r.senderRole}):</strong> {r.text}
                        </div>
                      ))}
                      <div className="flex gap-2">
                        <input
                          value={replyDraft[t.id] || ''}
                          onChange={(e) => setReplyDraft((prev) => ({ ...prev, [t.id]: e.target.value }))}
                          placeholder={bn ? 'গ্রাহককে উত্তর লিখুন...' : 'Write reply...'}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-[#C4932E]/40 text-xs"
                        />
                        <button
                          onClick={async () => {
                            const text = (replyDraft[t.id] || '').trim();
                            if (!text) return;
                            await apiRequest(`/api/support/tickets/${t.id}/reply`, {
                              method: 'POST',
                              body: JSON.stringify({ text }),
                            });
                            setReplyDraft((prev) => ({ ...prev, [t.id]: '' }));
                            loadData();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#9E1B32] text-white text-xs font-semibold cursor-pointer"
                        >
                          Send
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* ANNOUNCEMENTS */}
            {tab === 'notifications' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiRequest('/api/admin/notifications', {
                    method: 'POST',
                    body: JSON.stringify({
                      userId: 'all',
                      titleBn: notifTitleBn,
                      titleEn: notifTitleBn,
                      messageBn: notifMsgBn,
                      messageEn: notifMsgBn,
                    }),
                  });
                  setNotifTitleBn('');
                  setNotifMsgBn('');
                  setNotifMsg(bn ? 'সকল সদস্যের কাছে ঘোষণা পাঠানো হয়েছে।' : 'Announcement sent to all users.');
                }}
                className="space-y-4 max-w-xl"
              >
                <h3 className="text-lg font-bold text-[#9E1B32]">{bn ? 'সকল সদস্যকে নোটিফিকেশন / ঘোষণা পাঠান' : 'Broadcast Announcement'}</h3>
                {notifMsg && <p className="text-sm text-[#9E1B32] font-medium">{notifMsg}</p>}
                <input required placeholder={bn ? 'শিরোনাম' : 'Title'} value={notifTitleBn} onChange={(e) => setNotifTitleBn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/40 text-sm" />
                <textarea required rows={4} placeholder={bn ? 'বার্তা লিখুন...' : 'Message...'} value={notifMsgBn} onChange={(e) => setNotifMsgBn(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/40 text-sm" />
                <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#9E1B32] text-white text-sm font-semibold cursor-pointer">
                  {bn ? 'ঘোষণা পাঠান' : 'Send Announcement'}
                </button>
              </form>
            )}

            {/* MULTI-DEVICE SESSIONS & LOGIN HISTORY */}
            {tab === 'devices' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-lg font-bold text-[#9E1B32]">
                    {bn ? 'সক্রিয় ডিভাইস ও রিমোট লগআউট' : 'Active Devices & Multi-Device Control'}
                  </h3>
                  <button
                    onClick={async () => {
                      await apiRequest('/api/auth/sessions/revoke-others', { method: 'POST' });
                      setBanner(bn ? 'অন্যান্য সকল ডিভাইস থেকে লগআউট সম্পন্ন হয়েছে।' : 'Logged out of all other devices.');
                      loadData();
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#9E1B32] text-white text-xs font-semibold cursor-pointer"
                  >
                    {bn ? 'অন্যান্য সব ডিভাইস লগআউট করুন' : 'Logout All Other Devices'}
                  </button>
                </div>
                <div className="divide-y divide-[#C4932E]/20 border border-[#C4932E]/30 rounded-xl overflow-hidden">
                  {sessions.map((s) => (
                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                      <div>
                        <p className="font-semibold text-[#9E1B32]">
                          {s.deviceLabel} {s.isCurrent ? `(${bn ? 'বর্তমান ডিভাইস' : 'Current'})` : ''}
                        </p>
                        <p className="text-xs text-[#1F1517]/65 tabular-nums">
                          {s.ip} · {s.trusted ? 'Trusted' : 'New Device'} · {new Date(s.lastActiveAt).toLocaleString()}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        {!s.trusted && (
                          <button
                            onClick={async () => {
                              await apiRequest(`/api/auth/sessions/${s.id}/trust`, { method: 'POST' });
                              loadData();
                            }}
                            className="text-xs text-[#9E1B32] hover:underline font-medium cursor-pointer"
                          >
                            {bn ? 'বিশ্বস্ত হিসেবে চিহ্নিত করুন' : 'Authorize Device'}
                          </button>
                        )}
                        {!s.isCurrent && (
                          <button
                            onClick={async () => {
                              await apiRequest(`/api/auth/sessions/${s.id}`, { method: 'DELETE' });
                              loadData();
                            }}
                            className="text-xs text-[#9E1B32] hover:underline font-medium cursor-pointer"
                          >
                            {bn ? 'রিমোট লগআউট' : 'Remote Logout'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <h4 className="font-bold text-[#9E1B32] text-sm mb-2">{bn ? 'লগইন ইতিহাস' : 'Login History'}</h4>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#C4932E]/15 border border-[#C4932E]/25 rounded-xl">
                    {loginHistory.map((h) => (
                      <div key={h.id} className="px-4 py-2 text-xs flex flex-wrap justify-between gap-2 tabular-nums">
                        <span><strong>{h.deviceLabel}</strong> · {h.ip} · {h.status}</span>
                        <span className="text-[#1F1517]/60">{new Date(h.timestamp).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* AUDIT LOGS */}
            {tab === 'audit' && isOwner && (
              <div className="space-y-3">
                <h3 className="text-lg font-bold text-[#9E1B32]">{bn ? 'সম্পূর্ণ অ্যাডমিন অডিট লগ' : 'Administrative Audit Logs'}</h3>
                <div className="max-h-[520px] overflow-y-auto divide-y divide-[#C4932E]/20 border border-[#C4932E]/30 rounded-xl">
                  {auditLogs.map((l) => (
                    <div key={l.id} className="px-4 py-2.5 text-xs space-y-0.5 tabular-nums">
                      <div className="flex flex-wrap justify-between gap-2">
                        <span className="font-bold text-[#9E1B32]">{l.actorName} ({l.actorRole}) · {l.action}</span>
                        <span className="text-[#1F1517]/55">{new Date(l.timestamp).toLocaleString()}</span>
                      </div>
                      <p className="text-[#1F1517]/80">{l.details} · IP: {l.ip}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* PLATFORM SETTINGS & BACKUP */}
            {tab === 'settings' && isOwner && settingsForm && (
              <div className="space-y-8">
                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <h3 className="text-lg font-bold text-[#9E1B32]">{bn ? 'অ্যাপ্লিকেশন ও সেবার সময়সূচি সেটিংস' : 'Application & Service Hour Settings'}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1">{bn ? 'যোগাযোগ নম্বর' : 'Contact Phone'}</label>
                      <input value={settingsForm.contactPhone} onChange={(e) => setSettingsForm({ ...settingsForm, contactPhone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C4932E]/40 text-sm font-mono" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{bn ? 'হোয়াটসঅ্যাপ নম্বর' : 'WhatsApp Number'}</label>
                      <input value={settingsForm.whatsappPhone} onChange={(e) => setSettingsForm({ ...settingsForm, whatsappPhone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C4932E]/40 text-sm font-mono" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{bn ? 'প্রাথমিক বিকাশ নম্বর' : 'Primary bKash Number'}</label>
                      <input value={settingsForm.bkashNumber} onChange={(e) => setSettingsForm({ ...settingsForm, bkashNumber: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C4932E]/45 text-sm font-mono" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{bn ? 'দ্বিতীয় বিকাশ নম্বর (ঐচ্ছিক)' : 'Secondary bKash Number (Optional)'}</label>
                      <input value={settingsForm.secondaryBkashNumber || ''} onChange={(e) => setSettingsForm({ ...settingsForm, secondaryBkashNumber: e.target.value })} placeholder="01XXXXXXXXX" className="w-full px-3 py-2 rounded-lg border border-[#C4932E]/45 text-sm font-mono" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{bn ? 'বিকাশ গেটওয়ে মোড' : 'bKash Gateway Mode'}</label>
                      <select
                        value={settingsForm.bkashGatewayMode || 'manual'}
                        onChange={(e) => setSettingsForm({ ...settingsForm, bkashGatewayMode: e.target.value as 'manual' | 'pgw_ready' })}
                        className="w-full px-3 py-2 rounded-lg border border-[#C4932E]/45 text-sm bg-white"
                      >
                        <option value="manual">{bn ? 'ম্যানুয়াল TrxID যাচাই (সক্রিয়)' : 'Manual TrxID Verification (Active)'}</option>
                        <option value="pgw_ready">{bn ? 'bKash PGW প্রস্তুত (মার্চেন্ট API লাগবে)' : 'bKash PGW Ready (Requires Merchant API)'}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{bn ? 'ভিআইপি ফি (BDT)' : 'VIP Fee (BDT)'}</label>
                      <input type="number" value={settingsForm.vipFee} onChange={(e) => setSettingsForm({ ...settingsForm, vipFee: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[#C4932E]/45 text-sm font-mono" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{bn ? 'ভিআইপি মেয়াদ (দিন)' : 'VIP Duration (days)'}</label>
                      <input type="number" value={settingsForm.vipDurationDays} onChange={(e) => setSettingsForm({ ...settingsForm, vipDurationDays: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[#C4932E]/45 text-sm font-mono" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Regular Start (hr)</label>
                      <input type="number" min={0} max={23} value={settingsForm.regularStartHour} onChange={(e) => setSettingsForm({ ...settingsForm, regularStartHour: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[#C4932E]/40 text-sm font-mono" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Regular End (hr)</label>
                      <input type="number" min={1} max={24} value={settingsForm.regularEndHour} onChange={(e) => setSettingsForm({ ...settingsForm, regularEndHour: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[#C4932E]/40 text-sm font-mono" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">VIP Start (hr)</label>
                      <input type="number" min={0} max={23} value={settingsForm.vipStartHour} onChange={(e) => setSettingsForm({ ...settingsForm, vipStartHour: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[#C4932E]/40 text-sm font-mono" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">VIP End (hr)</label>
                      <input type="number" min={1} max={24} value={settingsForm.vipEndHour} onChange={(e) => setSettingsForm({ ...settingsForm, vipEndHour: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[#C4932E]/40 text-sm font-mono" />
                    </div>
                  </div>

                  <div className="space-y-2 pt-2">
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <input type="checkbox" checked={settingsForm.aiEnabled} onChange={(e) => setSettingsForm({ ...settingsForm, aiEnabled: e.target.checked })} className="accent-[#9E1B32]" />
                      {bn ? 'এআই সহকারী চালু রাখুন' : 'Enable AI Assistant'}
                    </label>
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <input type="checkbox" checked={Boolean(settingsForm.aiAllowSuggestions)} onChange={(e) => setSettingsForm({ ...settingsForm, aiAllowSuggestions: e.target.checked })} className="accent-[#9E1B32]" />
                      {bn ? 'নাম-পরিচয় গোপন রেখে অনুমোদিত প্রোফাইল থেকে এআই-কে সাধারণ ধারণা দিতে দিন' : 'Allow AI general anonymized suggestions from approved profiles'}
                    </label>
                    <textarea
                      rows={3}
                      value={settingsForm.aiCustomInstruction || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, aiCustomInstruction: e.target.value })}
                      placeholder={bn ? 'এআই সহকারীর জন্য অতিরিক্ত নির্দেশনা...' : 'Custom AI assistant instructions...'}
                      className="w-full px-3.5 py-2 rounded-lg border border-[#C4932E]/40 text-sm"
                    />
                  </div>
                  <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#9E1B32] text-white text-sm font-semibold cursor-pointer">
                    {bn ? 'সেটিংস সংরক্ষণ করুন' : 'Save Platform Settings'}
                  </button>
                </form>

                <div className="pt-5 border-t border-[#C4932E]/30 space-y-3">
                  <h4 className="font-bold text-[#9E1B32]">{bn ? 'ডাটাবেস ব্যাকআপ ও রিস্টোর' : 'Database Backup & Restore'}</h4>
                  <div className="flex flex-wrap gap-3">
                    <button onClick={handleDownloadBackup} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#9E1B32] text-white text-sm font-semibold cursor-pointer">
                      <Download className="w-4 h-4" />
                      {bn ? 'সম্পূর্ণ ব্যাকআপ ডাউনলোড (JSON)' : 'Download Full Backup (JSON)'}
                    </button>
                    <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#9E1B32] text-[#9E1B32] text-sm font-semibold cursor-pointer">
                      <Upload className="w-4 h-4" />
                      {bn ? 'ব্যাকআপ রিস্টোর করুন' : 'Restore Backup JSON'}
                      <input type="file" accept="application/json" className="hidden" onChange={(e) => handleRestoreBackup(e.target.files?.[0])} />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Private Biodata Inspector Modal */}
      {selectedBio && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3A0A14]/80 p-4 overflow-y-auto">
          <div className="relative w-full max-w-3xl max-h-[88vh] overflow-y-auto bg-[#FDFBF8] rounded-2xl frame-wedding p-6 shadow-2xl space-y-4">
            <button onClick={() => setSelectedBio(null)} className="absolute top-4 right-4 p-2 rounded-full hover:bg-black/10 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-xl font-bold text-[#9E1B32]">
              {selectedBio.profileCode} — {selectedBio.fullName}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
              <p><strong>Age / Gender:</strong> {selectedBio.age} / {selectedBio.gender}</p>
              <p><strong>Phone:</strong> {selectedBio.phone}</p>
              <p><strong>Religion / Marital:</strong> {selectedBio.religion} / {selectedBio.maritalStatus}</p>
              <p><strong>District / Upazila:</strong> {selectedBio.district} / {selectedBio.upazila}</p>
              <p><strong>Education:</strong> {selectedBio.educationLevel} ({selectedBio.institution})</p>
              <p><strong>Occupation:</strong> {selectedBio.occupation} {selectedBio.workplace ? `· ${selectedBio.workplace}` : ''}</p>
              <p><strong>Father / Mother:</strong> {selectedBio.fatherName} / {selectedBio.motherName}</p>
              <p><strong>Guardian:</strong> {selectedBio.guardianName} ({selectedBio.guardianPhone})</p>
              <p className="sm:col-span-2"><strong>Expectations:</strong> {selectedBio.additionalExpectations}</p>
            </div>
            <div className="pt-3 border-t border-[#C4932E]/30 space-y-2">
              <h4 className="font-bold text-sm text-[#9E1B32]">
                {bn ? 'গোপনীয় ছবি ও সিভি ডকুমেন্টসমূহ' : 'Private Uploaded Photographs & CVs'}
              </h4>
              {(!selectedBio.documents || selectedBio.documents.length === 0) ? (
                <p className="text-xs text-[#5C4B4F]">No files uploaded.</p>
              ) : (
                selectedBio.documents.map((d) => (
                  <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-[#C4932E]/25 text-xs">
                    <span><strong>{d.category}</strong> · {d.originalName}</span>
                    <div className="flex gap-2">
                      <button onClick={() => handlePreviewPrivateDoc(d)} className="text-[#9E1B32] hover:underline font-medium cursor-pointer">Preview</button>
                      <button onClick={() => handleVerifyDoc(d)} className="inline-flex items-center gap-1 text-[#7C1427] hover:underline font-medium cursor-pointer">
                        <CheckCircle2 className="w-3 h-3" /> {d.verified ? 'Verified' : 'Mark Verified'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
            {isOwner && (
              <div className="pt-4 border-t border-[#C4932E]/30 flex flex-wrap gap-2 justify-between items-center">
                <div className="flex gap-2">
                  <button
                    onClick={async () => {
                      await apiRequest(`/api/admin/biodatas/${selectedBio.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ promotedDays: 15 }),
                      });
                      setBanner(`${selectedBio.profileCode} promoted for 15 days`);
                      setSelectedBio(null);
                      loadData();
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#FBF6E9] border border-[#C4932E] text-[#7C1427] text-xs font-semibold cursor-pointer"
                  >
                    {bn ? '১৫ দিন প্রমোটেড করুন' : 'Promote 15 Days'}
                  </button>
                </div>
                <button
                  onClick={async () => {
                    if (!window.confirm(bn ? `${selectedBio.profileCode} স্থায়ীভাবে মুছে ফেলবেন?` : `Delete ${selectedBio.profileCode}?`)) return;
                    await apiRequest(`/api/admin/biodatas/${selectedBio.id}`, { method: 'DELETE' });
                    setSelectedBio(null);
                    setBanner(`Removed ${selectedBio.profileCode}`);
                    loadData();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#9E1B32] text-[#9E1B32] text-xs font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {bn ? 'বায়োডাটা মুছুন' : 'Remove Biodata'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Document Preview Lightbox */}
      {previewUrl && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-2xl bg-white rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 bg-[#9E1B32] text-white">
              <span className="text-sm font-semibold truncate">{previewUrl.name}</span>
              <button onClick={() => setPreviewUrl(null)} className="cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-3 bg-[#F8F2EE] max-h-[75vh] overflow-auto flex justify-center">
              {previewUrl.mime.startsWith('image/') ? (
                <img src={previewUrl.url} alt={previewUrl.name} className="max-h-[68vh] object-contain rounded" />
              ) : (
                <iframe src={previewUrl.url} title={previewUrl.name} className="w-full h-[68vh] bg-white rounded" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
