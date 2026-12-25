import React, { useEffect, useRef, useState } from 'react';
import {
  Phone,
  MessageCircle,
  Bot,
  Crown,
  ShieldCheck,
  FileText,
  Camera,
  UploadCloud,
  Search,
  Clock,
  Menu,
  X,
  CheckCircle2,
  UserCheck,
  Heart,
  Globe,
  ChevronDown,
  Sparkles,
  ExternalLink,
  Megaphone,
} from 'lucide-react';
import { apiRequest } from './lib/api';
import { ASSETS, SYLHET_DISTRICTS } from './lib/i18n';
import type {
  AuthUser,
  Language,
  PublicInfo,
  RegistrationType,
  ServicePackageItem,
} from './lib/types';
import { BrandLogo, OrnamentalDivider } from './components/BrandMark';
import { AuthModal } from './components/AuthModal';
import { AiAssistantPanel } from './components/AiAssistantPanel';
import { UserDashboard } from './components/UserDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { LegalModal, type LegalTopic } from './components/LegalModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { initNativeAndroidBridge } from './lib/native';

type ViewMode = 'home' | 'dashboard';

const DEFAULT_PUBLIC: PublicInfo = {
  ownerExists: true,
  googleSignInEnabled: false,
  settings: {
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
  },
  packages: [],
  ads: [],
  serviceStatus: {
    bangladeshTime: '12:00',
    regularOpen: true,
    vipOpen: true,
    regularWindowLabel: '9:00 AM – 10:00 PM',
    vipWindowLabel: '9:00 AM – 12:00 AM',
  },
  stats: {
    totalProfiles: 0,
    approvedProfiles: 0,
    completedMatches: 0,
  },
};

function isSafeExternalUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export default function App() {
  const [language, setLanguage] = useState<Language>('bn');
  const bn = language === 'bn';

  const [publicInfo, setPublicInfo] = useState<PublicInfo>(DEFAULT_PUBLIC);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [view, setView] = useState<ViewMode>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  // Modals
  const [authModal, setAuthModal] = useState<{
    mode: 'login' | 'register' | 'owner-setup' | 'reset';
    regType?: RegistrationType;
  } | null>(null);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [legalTopic, setLegalTopic] = useState<LegalTopic | null>(null);

  // Matchmaking request form state
  const [mrName, setMrName] = useState('');
  const [mrPhone, setMrPhone] = useState('');
  const [mrGender, setMrGender] = useState<'Bride' | 'Groom'>('Bride');
  const [mrAge, setMrAge] = useState('22–28');
  const [mrDistrict, setMrDistrict] = useState(SYLHET_DISTRICTS[0]);
  const [mrEdu, setMrEdu] = useState('');
  const [mrNotes, setMrNotes] = useState('');
  const [mrStatusMsg, setMrStatusMsg] = useState('');
  const [mrLoading, setMrLoading] = useState(false);

  // Contact form state
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cSubject, setCSubject] = useState('');
  const [cMessage, setCMessage] = useState('');
  const [cStatusMsg, setCStatusMsg] = useState('');
  const [cLoading, setCLoading] = useState(false);

  const loadPublic = async () => {
    try {
      const info = await apiRequest<PublicInfo>('/api/public/info');
      setPublicInfo(info);
    } catch (err) {
      console.error('Failed to load public info:', err);
    }
  };

  useEffect(() => {
    const isAdminRoute =
      window.location.pathname === '/admin' ||
      window.location.pathname === '/owner-setup' ||
      window.location.hash === '#admin' ||
      window.location.search.includes('admin=1');

    Promise.all([
      apiRequest<PublicInfo>('/api/public/info').catch(() => DEFAULT_PUBLIC),
      apiRequest<{ user: AuthUser }>('/api/auth/me').catch(() => null),
    ]).then(([info, meRes]) => {
      setPublicInfo(info);
      if (meRes?.user) {
        setUser(meRes.user);
        if (isAdminRoute) {
          setView('dashboard');
        }
      } else if (isAdminRoute) {
        setAuthModal({
          mode: info.ownerExists ? 'login' : 'owner-setup',
        });
      }
    });
  }, []);

  // Keep latest UI state in ref so Android hardware back button always behaves predictably
  const uiStateRef = useRef({
    authModal,
    aiModalOpen,
    legalTopic,
    mobileMenuOpen,
    view,
  });
  uiStateRef.current = { authModal, aiModalOpen, legalTopic, mobileMenuOpen, view };

  useEffect(() => {
    let dispose: (() => void) | undefined;
    initNativeAndroidBridge({
      onBackButton: () => {
        const s = uiStateRef.current;
        if (s.authModal) {
          setAuthModal(null);
          return true;
        }
        if (s.aiModalOpen) {
          setAiModalOpen(false);
          return true;
        }
        if (s.legalTopic) {
          setLegalTopic(null);
          return true;
        }
        if (s.mobileMenuOpen) {
          setMobileMenuOpen(false);
          return true;
        }
        if (s.view === 'dashboard') {
          setView('home');
          return true;
        }
        return false;
      },
      onResume: () => {
        void loadPublic();
      },
    }).then((fn) => {
      dispose = fn;
    });
    return () => {
      dispose?.();
    };
  }, []);

  const handleAuthenticated = (authedUser: AuthUser) => {
    setUser(authedUser);
    setAuthModal(null);
    loadPublic();
    setView('dashboard');
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      /* ignore */
    }
    setUser(null);
    setView('home');
  };

  const requireLoginThen = (regType: RegistrationType = 'bride') => {
    if (user) {
      setView('dashboard');
    } else {
      setAuthModal({ mode: 'register', regType });
    }
  };

  const handleMatchRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMrLoading(true);
    setMrStatusMsg('');
    try {
      await apiRequest('/api/public/match-requests', {
        method: 'POST',
        body: JSON.stringify({
          requesterName: mrName,
          phone: mrPhone,
          preferredGender: mrGender,
          preferredAgeRange: mrAge,
          preferredDistrict: mrDistrict,
          preferredEducation: mrEdu,
          notes: mrNotes,
        }),
      });
      setMrName('');
      setMrPhone('');
      setMrEdu('');
      setMrNotes('');
      setMrStatusMsg(
        bn
          ? 'আপনার ম্যাচমেকিং অনুরোধ গোপনীয়ভাবে মালিকের ড্যাশবোর্ডে পাঠানো হয়েছে। শীঘ্রই যোগাযোগ করা হবে।'
          : 'Your matchmaking request has been privately delivered to the Owner. We will contact you shortly.'
      );
    } catch (err) {
      setMrStatusMsg(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setMrLoading(false);
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCLoading(true);
    setCStatusMsg('');
    try {
      await apiRequest('/api/public/contact', {
        method: 'POST',
        body: JSON.stringify({ name: cName, phone: cPhone, subject: cSubject, message: cMessage }),
      });
      setCName('');
      setCPhone('');
      setCSubject('');
      setCMessage('');
      setCStatusMsg(
        bn
          ? 'আপনার বার্তা সফলভাবে পাঠানো হয়েছে। ধন্যবাদ!'
          : 'Your message was received. Our team will respond within service hours.'
      );
    } catch (err) {
      setCStatusMsg(err instanceof Error ? err.message : 'Message failed');
    } finally {
      setCLoading(false);
    }
  };

  const { settings, serviceStatus } = publicInfo;
  const cms = settings.cms;
  const activePackages: ServicePackageItem[] = (publicInfo.packages || []).filter((p) => p.active);
  const activeAds = (publicInfo.ads || []).filter((a) => a.active);
  const faqs = cms?.faqs || [];
  const whatsappUrl = `https://wa.me/88${settings.whatsappPhone.replace(/\D/g, '').replace(/^88/, '')}`;

  const heroTitle = bn
    ? cms?.heroTitleBn || 'SYLHETI GHOTOK — বিশ্বস্ত ও গোপনীয় ডিজিটাল ঘটকালি'
    : cms?.heroTitleEn || 'SYLHETI GHOTOK — Trusted & Private Digital Matchmaking';

  const heroSubtitle = bn
    ? cms?.heroSubtitleBn ||
      'সিলেটের ঐতিহ্য, পারিবারিক সম্মান ও আধুনিক নিরাপত্তার সমন্বয়ে পরিপূর্ণ বৈবাহিক ব্যবস্থাপনা। প্রতিটি বায়োডাটা, ছবি এবং সিভি শুধুমাত্র মালিক ঘটকের গোপনীয় তত্ত্বাবধানে পর্যালোচিত হয়।'
    : cms?.heroSubtitleEn ||
      'Blending Sylheti family tradition with strict digital privacy. Every submitted biodata, photograph, and CV is reviewed confidentially by our Owner Ghotok before any family introduction.';

  // Authenticated Dashboard Route
  if (view === 'dashboard' && user) {
    if (user.role !== 'user') {
      return (
        <>
          <AdminDashboard
            user={user}
            language={language}
            onLogout={handleLogout}
            onBackHome={() => setView('home')}
            onSettingsUpdated={loadPublic}
          />
          <OfflineIndicator language={language} />
        </>
      );
    }
    return (
      <>
        <UserDashboard
          user={user}
          language={language}
          settings={settings}
          serviceStatus={serviceStatus}
          onUserUpdated={setUser}
          onLogout={handleLogout}
          onBackHome={() => setView('home')}
        />
        <OfflineIndicator language={language} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-wedding-ivory text-[#1F1517] flex flex-col">
      {/* STRICT 3-ZONE SINGLE-LINE TOP BAR */}
      <header className="sticky top-0 z-40 bg-[#9E1B32]/96 backdrop-blur-md border-b border-[#E4C16D]/50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Clean Wordmark */}
          <a
            href="#top"
            className="text-lg sm:text-xl font-bold tracking-wide text-[#F6E29C] whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            SYLHETI GHOTOK
          </a>

          {/* Zone 2: Concise Single-Line Navigation */}
          <nav className="hidden lg:flex items-center gap-6 text-[14px] font-medium text-white/95">
            <a href="#services" className="hover:text-[#F6E29C] transition-colors whitespace-nowrap shrink-0">
              {bn ? 'সেবাসমূহ' : 'Services'}
            </a>
            <a href="#packages" className="hover:text-[#F6E29C] transition-colors whitespace-nowrap shrink-0">
              {bn ? 'প্যাকেজ ও ভিআইপি' : 'Packages & VIP'}
            </a>
            <a href="#matchmaking" className="hover:text-[#F6E29C] transition-colors whitespace-nowrap shrink-0">
              {bn ? 'ম্যাচমেকিং' : 'Matchmaking'}
            </a>
            <a href="#ai-section" className="hover:text-[#F6E29C] transition-colors whitespace-nowrap shrink-0">
              {bn ? 'এআই সহকারী' : 'AI Assistant'}
            </a>
            <a href="#contact" className="hover:text-[#F6E29C] transition-colors whitespace-nowrap shrink-0">
              {bn ? 'যোগাযোগ' : 'Contact'}
            </a>
          </nav>

          {/* Zone 3: Primary Action + Mobile Drawer Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => (user ? setView('dashboard') : setAuthModal({ mode: 'login' }))}
              className="px-4 py-2 rounded-lg bg-[#E4C16D] hover:bg-[#F6E29C] text-[#3A0A14] text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
            >
              {user ? (bn ? 'ড্যাশবোর্ড' : 'Dashboard') : (bn ? 'লগইন' : 'Sign In')}
            </button>
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg text-white hover:bg-white/15 cursor-pointer"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-[#7C1427] border-t border-[#E4C16D]/35 px-4 py-3 space-y-1 text-[15px] text-white">
            {[
              { href: '#services', label: bn ? 'সেবাসমূহ' : 'Services' },
              { href: '#packages', label: bn ? 'প্যাকেজ ও ভিআইপি' : 'Packages & VIP' },
              { href: '#matchmaking', label: bn ? 'ম্যাচমেকিং অনুরোধ' : 'Matchmaking Request' },
              { href: '#ai-section', label: bn ? 'এআই সহকারী' : 'AI Assistant' },
              ...(faqs.length > 0 ? [{ href: '#faq', label: bn ? 'সাধারণ প্রশ্ন (FAQ)' : 'FAQ' }] : []),
              { href: '#contact', label: bn ? 'যোগাযোগ ও সময়সূচি' : 'Contact Us' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2.5 border-b border-white/10 hover:text-[#F6E29C]"
              >
                {item.label}
              </a>
            ))}
            <div className="pt-2.5 flex items-center justify-between gap-3">
              <button
                onClick={() => setLanguage((l) => (l === 'bn' ? 'en' : 'bn'))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E4C16D]/50 text-xs font-semibold text-[#F6E29C]"
              >
                <Globe className="w-3.5 h-3.5" />
                {bn ? 'English' : 'বাংলা'}
              </button>
              <PWAInstallButton language={language} className="text-xs py-1.5 px-3" />
            </div>
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* HERO SECTION — RED, WHITE & GOLD */}
        <section className="relative overflow-hidden bg-[#7C1427] text-white">
          <img
            src={ASSETS.redGoldHero}
            alt="Luxury crimson red, ivory silk, and golden royal wedding backdrop"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#6B1122]/82 via-[#9E1B32]/74 to-[#5A0E1C]/92" />

          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-16 sm:pt-14 sm:pb-24 text-center">
            {/* Utility strip (language, BD time, install app, first-time owner setup) */}
            <div className="flex flex-wrap items-center justify-center gap-3 mb-7 text-xs sm:text-[13px] text-[#F6E29C]">
              <button
                onClick={() => setLanguage((l) => (l === 'bn' ? 'en' : 'bn'))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E4C16D]/55 bg-white/10 hover:bg-white/20 transition-colors cursor-pointer font-medium"
              >
                <Globe className="w-3.5 h-3.5" />
                {bn ? 'English' : 'বাংলা'}
              </button>
              <span className="text-white/90 tabular-nums">
                {bn ? `বাংলাদেশ সময় ${serviceStatus.bangladeshTime}` : `BD Time ${serviceStatus.bangladeshTime}`} ·{' '}
                {serviceStatus.regularOpen ? (bn ? 'নিয়মিত সেবা খোলা' : 'Regular Open') : (bn ? 'নিয়মিত সেবা বন্ধ' : 'Regular Closed')}
              </span>
              <PWAInstallButton language={language} className="text-xs py-1.5 px-3" />
              {!publicInfo.ownerExists && (
                <button
                  onClick={() => setAuthModal({ mode: 'owner-setup' })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E4C16D] hover:bg-[#F6E29C] text-[#3A0A14] font-bold cursor-pointer"
                >
                  <Crown className="w-3.5 h-3.5" />
                  {bn ? 'প্রথমবার মালিক সেটআপ' : 'First-Time Owner Setup'}
                </button>
              )}
            </div>

            <div className="flex justify-center mb-5">
              <BrandLogo size={88} />
            </div>

            <h1
              className="text-3xl sm:text-5xl lg:text-[54px] font-bold text-white tracking-tight leading-[1.28] max-w-4xl mx-auto"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {heroTitle}
            </h1>

            <OrnamentalDivider light />

            <p className="text-[15px] sm:text-lg text-white/95 max-w-2xl mx-auto leading-[1.75]">
              {heroSubtitle}
            </p>

            {/* Primary Registration CTAs */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <button
                onClick={() => requireLoginThen('bride')}
                className="px-7 py-3.5 rounded-xl bg-white hover:bg-[#FDFBF8] text-[#9E1B32] font-bold text-[15px] transition-colors shadow-lg cursor-pointer whitespace-nowrap"
              >
                {bn ? 'পাত্রী হিসেবে নিবন্ধন' : 'Register as Bride'}
              </button>
              <button
                onClick={() => requireLoginThen('groom')}
                className="px-7 py-3.5 rounded-xl bg-[#E4C16D] hover:bg-[#F6E29C] text-[#3A0A14] font-bold text-[15px] transition-colors shadow-lg cursor-pointer whitespace-nowrap"
              >
                {bn ? 'পাত্র হিসেবে নিবন্ধন' : 'Register as Groom'}
              </button>
              <button
                onClick={() => requireLoginThen('guardian')}
                className="px-6 py-3.5 rounded-xl border-2 border-[#E4C16D]/80 bg-white/10 hover:bg-white/20 text-white font-semibold text-[15px] transition-colors cursor-pointer whitespace-nowrap"
              >
                {bn ? 'অভিভাবক নিবন্ধন' : 'Guardian Registration'}
              </button>
            </div>

            <p className="mt-5 text-[13px] text-[#F6E29C] font-medium">
              {bn
                ? `শুধুমাত্র ১৮+ প্রাপ্তবয়স্কদের জন্য · সম্পূর্ণ গোপনীয়তা · কল ও হোয়াটসঅ্যাপ: ${settings.contactPhone}`
                : `Adults 18+ Only · Strictly Private · Call & WhatsApp: ${settings.contactPhone}`}
            </p>
          </div>
        </section>

        {/* QUICK ACTION SERVICES BAR */}
        <section id="services" className="max-w-7xl mx-auto px-4 sm:px-6 -mt-8 relative z-10">
          <div className="bg-white rounded-2xl frame-wedding p-4 sm:p-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { icon: <FileText className="w-5 h-5" />, label: bn ? 'বায়োডাটা জমা' : 'Submit Biodata', onClick: () => requireLoginThen('bride') },
              { icon: <Camera className="w-5 h-5" />, label: bn ? 'ছবি আপলোড' : 'Upload Photo', onClick: () => requireLoginThen('bride') },
              { icon: <UploadCloud className="w-5 h-5" />, label: bn ? 'সিভি আপলোড' : 'Upload CV', onClick: () => requireLoginThen('groom') },
              { icon: <Search className="w-5 h-5" />, label: bn ? 'ম্যাচমেকিং অনুরোধ' : 'Match Request', href: '#matchmaking' },
              { icon: <Bot className="w-5 h-5" />, label: bn ? 'এআই সহকারী' : 'AI Assistant', onClick: () => setAiModalOpen(true) },
              { icon: <Crown className="w-5 h-5" />, label: bn ? 'প্যাকেজ ও বিকাশ' : 'Packages & Pay', href: '#packages' },
            ].map((action) =>
              action.href ? (
                <a
                  key={action.label}
                  href={action.href}
                  className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl bg-[#FDFBF8] hover:bg-[#9E1B32] hover:text-white text-[#9E1B32] border border-[#C4932E]/30 transition-colors text-center text-[14px] font-semibold leading-snug"
                >
                  {action.icon}
                  <span>{action.label}</span>
                </a>
              ) : (
                <button
                  key={action.label}
                  onClick={action.onClick}
                  className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl bg-[#FDFBF8] hover:bg-[#9E1B32] hover:text-white text-[#9E1B32] border border-[#C4932E]/30 transition-colors text-center text-[14px] font-semibold leading-snug cursor-pointer"
                >
                  {action.icon}
                  <span>{action.label}</span>
                </button>
              )
            )}
          </div>
        </section>

        {/* SPONSORED ADS BANNER (Shown ONLY when Owner has active ads) */}
        {activeAds.length > 0 && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10">
            <div className="space-y-3">
              {activeAds.map((ad) => (
                <div
                  key={ad.id}
                  className="rounded-2xl bg-white border border-[#C4932E]/40 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div className="p-2.5 rounded-xl bg-[#FBF6E9] text-[#9E1B32] shrink-0">
                      <Megaphone className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#7C1427] bg-[#FBF6E9] border border-[#C4932E]/40 px-2 py-0.5 rounded">
                          {bn ? 'স্পন্সর্ড / বিজ্ঞাপন' : 'Sponsored'}
                        </span>
                        <span className="text-xs font-medium text-[#5C4B4F]">{ad.sponsorName}</span>
                      </div>
                      <h3 className="text-base font-bold text-[#1F1517]">
                        {bn ? ad.titleBn : ad.titleEn}
                      </h3>
                      <p className="text-sm text-[#5C4B4F] leading-relaxed mt-0.5">
                        {bn ? ad.bodyBn : ad.bodyEn}
                      </p>
                    </div>
                  </div>
                  {isSafeExternalUrl(ad.targetUrl) && (
                    <a
                      href={ad.targetUrl}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#9E1B32] hover:bg-[#7C1427] text-white text-sm font-semibold whitespace-nowrap shrink-0"
                    >
                      <span>{bn ? 'বিস্তারিত' : 'Learn More'}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* EDITORIAL & PRIVATE MATCHMAKING WORKFLOW */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-stretch">
            <div className="rounded-2xl overflow-hidden frame-wedding bg-[#F8F2EE] flex items-center justify-center">
              <img
                src={ASSETS.brideGroomArt}
                alt="Traditional Sylheti bride and groom illustration inside golden wedding arch"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover min-h-[300px]"
              />
            </div>

            <div className="flex flex-col justify-center space-y-6">
              <div>
                <p className="text-sm font-bold text-[#9E1B32]">
                  {bn ? 'গোপনীয় পারিবারিক ঘটকালি প্রক্রিয়া' : 'Private Matchmaking Process'}
                </p>
                <h2
                  className="text-2xl sm:text-4xl font-bold text-[#1F1517] mt-1.5 leading-[1.3]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {bn ? 'আপনার তথ্য কখনোই সবার জন্য উন্মুক্ত করা হয় না' : 'Your Profile Stays Strictly Private'}
                </h2>
              </div>
              <p className="text-[15px] text-[#5C4B4F] leading-[1.8]">
                {bn
                  ? 'সাধারণ ম্যাট্রিমনি সাইটের মতো এখানে অন্য ব্যবহারকারীরা আপনার ছবি, ফোন নম্বর বা ঠিকানা দেখতে পারবেন না। ড্যাশবোর্ডে শুধুমাত্র গোপন প্রোফাইল কোডের মাধ্যমে স্মার্ট সাজেশন দেখা যায়, আর চূড়ান্ত পরিচিতি উভয় পরিবারের সম্মতি ও মালিকের অনুমোদনেই হয়।'
                  : 'Unlike public directories, members never browse your name, photo, phone number, or family details. Smart suggestions show anonymized profile codes only, and real introductions occur strictly after mutual consent and Owner approval.'}
              </p>

              <ol className="divide-y divide-[#C4932E]/25 border-t border-b border-[#C4932E]/25">
                {[
                  bn ? '০১. প্রাপ্তবয়স্ক (১৮+) নিবন্ধন ও সম্পূর্ণ বায়োডাটা জমা' : '01. Adult (18+) registration & complete biodata submission',
                  bn ? '০২. মোবাইল ক্যামেরা বা গ্যালারি থেকে ছবি ও PDF সিভি আপলোড' : '02. Secure upload of photographs, biodata PDF, and CV',
                  bn ? '০৩. মালিক ঘটকের ব্যক্তিগত পর্যালোচনা ও অনুমোদন' : '03. Private review & verification by Owner Super Admin',
                  bn ? '০৪. উভয় পরিবারের সম্মতিতে সম্মানজনক পারিবারিক পরিচিতি' : '04. Dignified family introduction with mutual consent',
                ].map((step) => (
                  <li key={step} className="py-3 text-[15px] font-medium text-[#1F1517] flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#C4932E] shrink-0" />
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              <div className="grid grid-cols-3 gap-4 pt-2 tabular-nums">
                <div className="rounded-xl bg-white border border-[#C4932E]/25 p-3.5 text-center">
                  <p className="text-2xl font-bold text-[#9E1B32] font-mono">{publicInfo.stats.totalProfiles}</p>
                  <p className="text-xs text-[#5C4B4F] mt-0.5">{bn ? 'নিবন্ধিত বায়োডাটা' : 'Profiles Submitted'}</p>
                </div>
                <div className="rounded-xl bg-white border border-[#C4932E]/25 p-3.5 text-center">
                  <p className="text-2xl font-bold text-[#9E1B32] font-mono">{publicInfo.stats.approvedProfiles}</p>
                  <p className="text-xs text-[#5C4B4F] mt-0.5">{bn ? 'অনুমোদিত প্রোফাইল' : 'Approved Profiles'}</p>
                </div>
                <div className="rounded-xl bg-white border border-[#C4932E]/25 p-3.5 text-center">
                  <p className="text-2xl font-bold text-[#C4932E] font-mono">{publicInfo.stats.completedMatches}</p>
                  <p className="text-xs text-[#5C4B4F] mt-0.5">{bn ? 'সফল বিবাহ' : 'Completed Matches'}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* PACKAGES, VIP MEMBERSHIP & DUAL BKASH PAYMENT */}
        <section id="packages" className="bg-[#F8F2EE] border-t border-b border-[#C4932E]/30 py-14 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="text-center max-w-2xl mx-auto">
              <p className="text-sm font-bold text-[#9E1B32]">
                {bn ? 'সদস্যপদ ও বিকাশ পেমেন্ট' : 'Membership, Services & bKash Payment'}
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold text-[#1F1517] mt-1.5" style={{ fontFamily: 'var(--font-display)' }}>
                {bn ? 'ফ্রি, ভিআইপি ও বিশেষ ঘটকালি প্যাকেজ' : 'Free, VIP & Premium Matchmaking Services'}
              </h2>
              <p className="text-sm text-[#5C4B4F] mt-2 leading-relaxed">
                {bn
                  ? 'সকল পেইড প্যাকেজ বিকাশে সেন্ড মানি করে TrxID জমার পর মালিক যাচাই করে সক্রিয় করেন। কোনো প্যাকেজেই বিবাহের নিশ্চয়তা প্রদান করা হয় না।'
                  : 'All paid services are activated after manual Owner verification of your bKash TrxID. No service guarantees marriage.'}
              </p>
            </div>

            {/* Dynamic Package Cards + Free Card */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* Free Plan */}
              <div className="rounded-2xl bg-white border border-[#C4932E]/35 p-6 flex flex-col justify-between shadow-sm">
                <div>
                  <h3 className="text-xl font-bold text-[#1F1517]">{bn ? 'ফ্রি সদস্যপদ' : 'Free Membership'}</h3>
                  <p className="text-2xl font-bold text-[#9E1B32] font-mono mt-1.5 tabular-nums">BDT 0</p>
                  <ul className="mt-4 space-y-2.5 text-[14px] text-[#5C4B4F] leading-relaxed">
                    <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-[#C4932E] shrink-0 mt-0.5" /><span>{bn ? 'বিনামূল্যে নিবন্ধন ও বায়োডাটা জমা' : 'Free registration & biodata submission'}</span></li>
                    <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-[#C4932E] shrink-0 mt-0.5" /><span>{bn ? 'ব্যক্তিগত প্রোফাইল ও ফাইল ব্যবস্থাপনা' : 'Private profile & document uploads'}</span></li>
                    <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-[#C4932E] shrink-0 mt-0.5" /><span>{bn ? 'সিলেটি-বান্ধব এআই সহকারীর সহায়তা' : 'Sylheti-aware AI assistant guidance'}</span></li>
                    <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-[#C4932E] shrink-0 mt-0.5" /><span>{bn ? 'নিয়মিত সাপোর্ট (সকাল ৯ – রাত ১০)' : 'Regular support (9 AM – 10 PM)'}</span></li>
                  </ul>
                </div>
                <button
                  onClick={() => requireLoginThen('bride')}
                  className="mt-6 w-full py-2.5 rounded-xl border-2 border-[#9E1B32] text-[#9E1B32] hover:bg-[#9E1B32] hover:text-white font-semibold text-sm transition-colors cursor-pointer"
                >
                  {bn ? 'ফ্রি নিবন্ধন করুন' : 'Join Free'}
                </button>
              </div>

              {/* Owner-Managed Active Packages (or VIP fallback if empty) */}
              {activePackages.length > 0 ? (
                activePackages.map((pkg) => {
                  const isVip = pkg.serviceType === 'vip';
                  const feats = bn ? pkg.featuresBn : pkg.featuresEn;
                  return (
                    <div
                      key={pkg.id}
                      className={`rounded-2xl p-6 flex flex-col justify-between shadow-sm ${
                        isVip
                          ? 'bg-islamic-crimson text-white border border-[#E4C16D]'
                          : 'bg-white text-[#1F1517] border border-[#C4932E]/40'
                      }`}
                    >
                      <div>
                        <h3 className={`text-xl font-bold flex items-center gap-2 ${isVip ? 'text-[#F6E29C]' : 'text-[#9E1B32]'}`}>
                          {isVip ? <Crown className="w-5 h-5 shrink-0" /> : <Sparkles className="w-5 h-5 text-[#C4932E] shrink-0" />}
                          <span>{bn ? pkg.nameBn : pkg.nameEn}</span>
                        </h3>
                        <p className={`text-2xl font-bold font-mono mt-1.5 tabular-nums ${isVip ? 'text-white' : 'text-[#1F1517]'}`}>
                          BDT {pkg.priceBdt}
                          {pkg.durationDays > 0 && (
                            <span className={`text-xs font-sans font-normal ml-1.5 ${isVip ? 'text-[#F6E29C]/90' : 'text-[#5C4B4F]'}`}>
                              / {pkg.durationDays} {bn ? 'দিন' : 'days'}
                            </span>
                          )}
                        </p>
                        <p className={`text-[13px] mt-2 leading-relaxed ${isVip ? 'text-white/90' : 'text-[#5C4B4F]'}`}>
                          {bn ? pkg.descriptionBn : pkg.descriptionEn}
                        </p>
                        {feats && feats.length > 0 && (
                          <ul className={`mt-4 space-y-2 text-[14px] leading-relaxed ${isVip ? 'text-white/95' : 'text-[#5C4B4F]'}`}>
                            {feats.map((f) => (
                              <li key={f} className="flex gap-2">
                                <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${isVip ? 'text-[#F6E29C]' : 'text-[#C4932E]'}`} />
                                <span>{f}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <button
                        onClick={() => (user ? setView('dashboard') : setAuthModal({ mode: 'login' }))}
                        className={`mt-6 w-full py-2.5 rounded-xl font-bold text-sm transition-colors cursor-pointer ${
                          isVip
                            ? 'bg-[#E4C16D] hover:bg-[#F6E29C] text-[#3A0A14]'
                            : 'bg-[#9E1B32] hover:bg-[#7C1427] text-white'
                        }`}
                      >
                        {bn ? 'বিকাশ TrxID জমা দিন' : 'Order via bKash'}
                      </button>
                    </div>
                  );
                })
              ) : (
                <div className="rounded-2xl bg-islamic-crimson text-white border border-[#E4C16D] p-6 flex flex-col justify-between shadow-sm">
                  <div>
                    <h3 className="text-xl font-bold text-[#F6E29C] flex items-center gap-2">
                      <Crown className="w-5 h-5" />
                      {bn ? 'ভিআইপি মেম্বারশিপ' : 'VIP Membership'}
                    </h3>
                    <p className="text-2xl font-bold font-mono mt-1.5 tabular-nums">
                      BDT {settings.vipFee} <span className="text-xs font-sans font-normal text-[#F6E29C]/90">/ {settings.vipDurationDays}d</span>
                    </p>
                    <ul className="mt-4 space-y-2 text-[14px] text-white/95">
                      <li>• {bn ? 'অগ্রাধিকার ভিত্তিতে বায়োডাটা পর্যালোচনা' : 'Priority biodata review'}</li>
                      <li>• {bn ? 'অগ্রাধিকার ম্যাচমেকিং বিবেচনা' : 'Priority matchmaking consideration'}</li>
                      <li>• {bn ? 'বিশেষ ভিআইপি কাস্টমার সাপোর্ট' : 'Dedicated VIP customer support'}</li>
                      <li>• {bn ? 'বর্ধিত সেবা সময় (সকাল ৯ – রাত ১২)' : 'Extended hours (9 AM – 12 AM)'}</li>
                    </ul>
                  </div>
                  <button
                    onClick={() => (user ? setView('dashboard') : setAuthModal({ mode: 'login' }))}
                    className="mt-6 w-full py-2.5 rounded-xl bg-[#E4C16D] hover:bg-[#F6E29C] text-[#3A0A14] font-bold text-sm transition-colors cursor-pointer"
                  >
                    {bn ? 'বিকাশ TrxID জমা দিন' : 'Submit bKash Payment'}
                  </button>
                </div>
              )}
            </div>

            {/* Official Dual bKash Strip */}
            <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-6 items-center">
              <div className="rounded-2xl bg-white border border-[#C4932E]/45 p-5 sm:p-6 space-y-4">
                <h3 className="text-lg font-bold text-[#9E1B32]">
                  {bn ? 'অফিশিয়াল বিকাশ পেমেন্ট নম্বর (Send Money)' : 'Official bKash Numbers (Send Money)'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-xl bg-[#FDFBF8] border border-[#9E1B32]/20 p-4">
                    <p className="text-xs font-semibold text-[#5C4B4F]">{bn ? 'প্রাথমিক বিকাশ নম্বর' : 'Primary bKash'}</p>
                    <p className="text-2xl font-bold font-mono text-[#9E1B32] mt-1 tabular-nums">{settings.bkashNumber}</p>
                  </div>
                  {settings.secondaryBkashNumber ? (
                    <div className="rounded-xl bg-[#FDFBF8] border border-[#C4932E]/35 p-4">
                      <p className="text-xs font-semibold text-[#5C4B4F]">{bn ? 'দ্বিতীয় বিকাশ নম্বর' : 'Secondary bKash'}</p>
                      <p className="text-2xl font-bold font-mono text-[#7C1427] mt-1 tabular-nums">{settings.secondaryBkashNumber}</p>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-[#FDFBF8] border border-[#C4932E]/30 p-4 flex items-center text-sm text-[#5C4B4F] leading-relaxed">
                      {bn
                        ? 'পেমেন্ট পাঠিয়ে ড্যাশবোর্ডে TrxID জমা দিন — মালিক যাচাই করলেই সেবা সক্রিয় হবে।'
                        : 'Send Money, then submit your TrxID inside your dashboard for Owner verification.'}
                    </div>
                  )}
                </div>
              </div>
              <div className="rounded-2xl overflow-hidden frame-wedding bg-white h-48 sm:h-52">
                <img
                  src={ASSETS.weddingRings}
                  alt="Gold wedding rings on ivory silk with crimson petals"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* MATCHMAKING REQUEST FORM */}
        <section id="matchmaking" className="relative py-16 sm:py-20 bg-[#7C1427] text-white overflow-hidden">
          <img
            src={ASSETS.redGoldHero}
            alt="Crimson and gold wedding ornament background"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-20"
          />
          <div className="relative max-w-4xl mx-auto px-4 sm:px-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl sm:text-4xl font-bold text-[#F6E29C]" style={{ fontFamily: 'var(--font-display)' }}>
                {bn ? 'পাত্র বা পাত্রী অনুসন্ধান ও ম্যাচমেকিং অনুরোধ' : 'Search & Matchmaking Request'}
              </h2>
              <p className="text-[15px] text-white/90 mt-2 leading-relaxed">
                {bn
                  ? 'আপনার পছন্দের বিবরণ গোপনীয়ভাবে জানান — আমাদের মালিক ঘটক উপযুক্ত প্রস্তাব খুঁজে আপনার সাথে যোগাযোগ করবেন।'
                  : 'Share your family preferences privately. The Owner Ghotok will review suitable confidential matches and reach out.'}
              </p>
            </div>

            <form onSubmit={handleMatchRequestSubmit} className="rounded-2xl bg-[#FDFBF8] text-[#1F1517] p-6 sm:p-8 frame-wedding space-y-4">
              {mrStatusMsg && (
                <div className="rounded-lg bg-[#9E1B32]/10 border border-[#9E1B32]/25 px-4 py-3 text-sm font-medium text-[#7C1427]">
                  {mrStatusMsg}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input required placeholder={bn ? 'আপনার নাম *' : 'Your Name *'} value={mrName} onChange={(e) => setMrName(e.target.value)} className="px-4 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white text-[15px]" />
                <input required placeholder={bn ? 'মোবাইল নম্বর *' : 'Phone Number *'} value={mrPhone} onChange={(e) => setMrPhone(e.target.value)} className="px-4 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white text-[15px]" />
                <select value={mrGender} onChange={(e) => setMrGender(e.target.value as 'Bride' | 'Groom')} className="px-4 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white text-[15px]">
                  <option value="Bride">{bn ? 'পাত্রী খুঁজছি (Bride)' : 'Looking for Bride'}</option>
                  <option value="Groom">{bn ? 'পাত্র খুঁজছি (Groom)' : 'Looking for Groom'}</option>
                </select>
                <input required placeholder={bn ? 'পছন্দের বয়স (যেমন: ২২–২৮)' : 'Preferred Age Range'} value={mrAge} onChange={(e) => setMrAge(e.target.value)} className="px-4 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white text-[15px]" />
                <select value={mrDistrict} onChange={(e) => setMrDistrict(e.target.value)} className="px-4 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white text-[15px]">
                  {SYLHET_DISTRICTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <input placeholder={bn ? 'পছন্দের শিক্ষাগত যোগ্যতা' : 'Preferred Education'} value={mrEdu} onChange={(e) => setMrEdu(e.target.value)} className="px-4 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white text-[15px]" />
              </div>
              <textarea rows={3} placeholder={bn ? 'অতিরিক্ত প্রত্যাশা বা পারিবারিক তথ্য...' : 'Additional expectations...'} value={mrNotes} onChange={(e) => setMrNotes(e.target.value)} className="w-full px-4 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white text-[15px]" />
              <button type="submit" disabled={mrLoading} className="w-full sm:w-auto px-8 py-3 rounded-xl bg-[#9E1B32] hover:bg-[#7C1427] text-white text-[15px] font-bold cursor-pointer transition-colors">
                {mrLoading ? '...' : (bn ? 'গোপনীয় অনুরোধ পাঠান' : 'Submit Private Request')}
              </button>
            </form>
          </div>
        </section>

        {/* AI ASSISTANT SECTION */}
        <section id="ai-section" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-[0.85fr_1.15fr] gap-10 items-center">
            <div className="space-y-4">
              <p className="text-sm font-bold text-[#9E1B32]">
                {bn ? 'স্মার্ট এআই গাইড (বাংলা, সিলেটি ও ইংরেজি)' : 'Sylheti, Bangla & English AI Assistant'}
              </p>
              <h2 className="text-2xl sm:text-4xl font-bold text-[#1F1517] leading-[1.3]" style={{ fontFamily: 'var(--font-display)' }}>
                {bn ? 'সিলেটি, বাংলা বা ইংরেজিতে যেকোনো সহায়তা পান' : 'Step-by-Step Guidance in Sylheti, Bangla & English'}
              </h2>
              <p className="text-[15px] text-[#5C4B4F] leading-[1.8]">
                {bn
                  ? 'অ্যাকাউন্ট খোলা, সুন্দর বায়োডাটা ও পারিবারিক পরিচিতি লেখা, ছবি বা সিভি আপলোড, বিকাশ পেমেন্ট অথবা ঘটকের সাথে যোগাযোগ — সব প্রশ্ন করুন সরাসরি সিলেটি, বাংলা বা ইংরেজিতে।'
                  : 'Ask questions about creating an account, drafting a respectful biodata or family introduction, uploading documents, bKash payments, or contacting the Owner. Our AI strictly protects privacy.'}
              </p>
              <div className="space-y-2.5 text-[14px] font-medium text-[#1F1517] pt-2">
                <p className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-[#C4932E]" /> {bn ? 'গোপনীয় তথ্য কখনো প্রকাশ করে না' : 'Zero private data exposure'}</p>
                <p className="flex items-center gap-2"><UserCheck className="w-4 h-4 text-[#C4932E]" /> {bn ? 'চূড়ান্ত সিদ্ধান্ত সর্বদা মূল মালিকের' : 'Final matchmaking always authorized by Owner'}</p>
              </div>
            </div>
            <AiAssistantPanel language={language} embedded />
          </div>
        </section>

        {/* FAQ ACCORDION */}
        {faqs.length > 0 && (
          <section id="faq" className="max-w-4xl mx-auto px-4 sm:px-6 pb-16">
            <div className="text-center mb-8">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#9E1B32]" style={{ fontFamily: 'var(--font-display)' }}>
                {bn ? 'সাধারণ প্রশ্ন ও উত্তর (FAQ)' : 'Frequently Asked Questions'}
              </h2>
            </div>
            <div className="space-y-3">
              {faqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div key={faq.id} className="rounded-xl bg-white border border-[#C4932E]/35 overflow-hidden">
                    <button
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left font-semibold text-[15px] text-[#1F1517] hover:bg-[#FDFBF8] cursor-pointer"
                    >
                      <span>{bn ? faq.questionBn : faq.questionEn}</span>
                      <ChevronDown className={`w-4 h-4 text-[#9E1B32] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-[14px] text-[#5C4B4F] leading-[1.75] border-t border-[#C4932E]/15 pt-3">
                        {bn ? faq.answerBn : faq.answerEn}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* SERVICE HOURS & CONTACT US */}
        <section id="contact" className="bg-[#F8F2EE] border-t border-[#C4932E]/30 py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-10">
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#9E1B32]" style={{ fontFamily: 'var(--font-display)' }}>
                  {bn ? 'যোগাযোগ ও সেবার সময়সূচি' : 'Contact Us & Service Hours'}
                </h2>
                <p className="text-sm text-[#5C4B4F] mt-1.5 leading-relaxed">
                  {bn
                    ? cms?.supportInfoBn || 'বাংলাদেশ স্থানীয় সময় (Asia/Dhaka) অনুযায়ী সেবা প্রদান করা হয়।'
                    : cms?.supportInfoEn || 'All service schedules follow Bangladesh local time (Asia/Dhaka).'}
                </p>
              </div>

              <div className="rounded-xl bg-white border border-[#C4932E]/35 p-5 space-y-3 text-[14px] tabular-nums">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#C4932E]/20">
                  <span className="font-semibold text-[#1F1517] flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#C4932E]" /> {bn ? 'নিয়মিত সেবা' : 'Regular Service'}
                  </span>
                  <span>
                    {serviceStatus.regularWindowLabel} ·{' '}
                    <strong className={serviceStatus.regularOpen ? 'text-[#9E1B32]' : 'text-[#5C4B4F]'}>
                      {serviceStatus.regularOpen ? (bn ? 'খোলা' : 'Open') : (bn ? 'বন্ধ' : 'Closed')}
                    </strong>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#1F1517] flex items-center gap-2">
                    <Crown className="w-4 h-4 text-[#C4932E]" /> {bn ? 'ভিআইপি সেবা' : 'VIP Service'}
                  </span>
                  <span>
                    {serviceStatus.vipWindowLabel} ·{' '}
                    <strong className={serviceStatus.vipOpen ? 'text-[#9E1B32]' : 'text-[#5C4B4F]'}>
                      {serviceStatus.vipOpen ? (bn ? 'খোলা' : 'Open') : (bn ? 'বন্ধ' : 'Closed')}
                    </strong>
                  </span>
                </div>
                {!serviceStatus.regularOpen && (
                  <p className="text-xs text-[#7C1427] pt-1 leading-relaxed">
                    {bn
                      ? 'এই মুহূর্তে নিয়মিত সেবার সময় শেষ। জরুরি বার্তা বা হোয়াটসঅ্যাপ মেসেজ রেখে দিন — পরবর্তী কর্মঘণ্টায় উত্তর দেওয়া হবে।'
                      : 'Outside regular hours right now. Leave a message or WhatsApp note and we will reply when service resumes.'}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-3">
                <a
                  href={`tel:${settings.contactPhone}`}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#9E1B32] hover:bg-[#7C1427] text-white text-sm font-semibold transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  {bn ? `কল করুন: ${settings.contactPhone}` : `Call Now: ${settings.contactPhone}`}
                </a>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white border-2 border-[#9E1B32] text-[#9E1B32] hover:bg-[#9E1B32] hover:text-white text-sm font-semibold transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  {bn ? 'হোয়াটসঅ্যাপ চ্যাট' : 'WhatsApp Chat'}
                </a>
              </div>
              <p className="text-sm text-[#5C4B4F] font-mono tabular-nums">
                {bn ? `বিকাশ: ${settings.bkashNumber}` : `Primary bKash: ${settings.bkashNumber}`}
                {settings.secondaryBkashNumber ? ` · ${settings.secondaryBkashNumber}` : ''}
              </p>
            </div>

            <form onSubmit={handleContactSubmit} className="rounded-2xl bg-white border border-[#C4932E]/35 p-6 space-y-3.5 shadow-sm">
              <h3 className="text-lg font-bold text-[#9E1B32]">{bn ? 'মালিক বা সাপোর্টে বার্তা পাঠান' : 'Contact Owner / Customer Support'}</h3>
              {cStatusMsg && <p className="text-sm text-[#7C1427] bg-[#9E1B32]/8 px-3.5 py-2.5 rounded-lg">{cStatusMsg}</p>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required placeholder={bn ? 'আপনার নাম' : 'Your Name'} value={cName} onChange={(e) => setCName(e.target.value)} className="px-3.5 py-2.5 rounded-lg border border-[#C4932E]/40 text-[15px]" />
                <input required placeholder={bn ? 'ফোন নম্বর' : 'Phone Number'} value={cPhone} onChange={(e) => setCPhone(e.target.value)} className="px-3.5 py-2.5 rounded-lg border border-[#C4932E]/40 text-[15px]" />
              </div>
              <input required placeholder={bn ? 'বিষয়' : 'Subject'} value={cSubject} onChange={(e) => setCSubject(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/40 text-[15px]" />
              <textarea required rows={3} placeholder={bn ? 'আপনার বার্তা লিখুন...' : 'Write your message...'} value={cMessage} onChange={(e) => setCMessage(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/40 text-[15px]" />
              <button type="submit" disabled={cLoading} className="px-6 py-2.5 rounded-xl bg-[#9E1B32] hover:bg-[#7C1427] text-white text-sm font-semibold cursor-pointer">
                {cLoading ? '...' : (bn ? 'বার্তা পাঠান' : 'Send Message')}
              </button>
            </form>
          </div>
        </section>
      </main>

      {/* QUIET LUXURY RED & GOLD FOOTER */}
      <footer className="bg-[#5A0E1C] text-white/90 border-t border-[#E4C16D]/45 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <BrandLogo size={38} />
            <div>
              <p className="text-base font-bold text-[#F6E29C]" style={{ fontFamily: 'var(--font-display)' }}>
                SYLHETI GHOTOK
              </p>
              <p className="text-xs text-white/75 tabular-nums">
                {bn ? `যোগাযোগ: ${settings.contactPhone} · বিকাশ: ${settings.bkashNumber}` : `Call: ${settings.contactPhone} · bKash: ${settings.bkashNumber}`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-xs sm:text-[13px]">
            <button onClick={() => setLegalTopic('about')} className="hover:text-[#F6E29C] cursor-pointer">{bn ? 'আমাদের সম্পর্কে' : 'About Us'}</button>
            <button onClick={() => setLegalTopic('privacy')} className="hover:text-[#F6E29C] cursor-pointer">{bn ? 'গোপনীয়তা নীতি' : 'Privacy Policy'}</button>
            <button onClick={() => setLegalTopic('terms')} className="hover:text-[#F6E29C] cursor-pointer">{bn ? 'শর্তাবলী' : 'Terms & Conditions'}</button>
            <button onClick={() => setLegalTopic('faq')} className="hover:text-[#F6E29C] cursor-pointer">{bn ? 'প্রশ্নোত্তর (FAQ)' : 'FAQ'}</button>
            <button onClick={() => setLegalTopic('free-tech')} className="hover:text-[#F6E29C] cursor-pointer">{bn ? 'প্রযুক্তি ও সীমাবদ্ধতা' : 'Cost & Free-Tier Info'}</button>
            <button
              onClick={() => setAuthModal({ mode: publicInfo.ownerExists ? 'login' : 'owner-setup' })}
              className="text-[#F6E29C] hover:underline font-semibold cursor-pointer"
            >
              {publicInfo.ownerExists ? (bn ? 'মালিক / অ্যাডমিন লগইন' : 'Admin Login') : (bn ? 'মালিক সেটআপ' : 'Owner Setup')}
            </button>
          </div>

          <p className="text-xs text-white/70 flex items-center gap-1">
            <Heart className="w-3.5 h-3.5 text-[#E4C16D]" /> © {new Date().getFullYear()} SYLHETI GHOTOK
          </p>
        </div>
      </footer>

      {/* Floating AI Assistant Trigger */}
      {!aiModalOpen && (
        <button
          onClick={() => setAiModalOpen(true)}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#9E1B32] hover:bg-[#7C1427] text-[#F6E29C] border border-[#E4C16D] shadow-xl text-sm font-semibold transition-transform hover:scale-105 cursor-pointer"
          aria-label="Open AI Assistant"
        >
          <Bot className="w-5 h-5" />
          <span className="hidden sm:inline">{bn ? 'এআই সহকারী' : 'AI Assistant'}</span>
        </button>
      )}

      {/* AI Floating Modal */}
      {aiModalOpen && (
        <div className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-md">
          <AiAssistantPanel language={language} onClose={() => setAiModalOpen(false)} />
        </div>
      )}

      {/* Auth Modal */}
      {authModal && (
        <AuthModal
          mode={authModal.mode}
          initialRegType={authModal.regType}
          language={language}
          ownerExists={publicInfo.ownerExists}
          googleSignInEnabled={publicInfo.googleSignInEnabled}
          onClose={() => setAuthModal(null)}
          onAuthenticated={handleAuthenticated}
          onModeChange={(nextMode) => setAuthModal((prev) => ({ mode: nextMode, regType: prev?.regType }))}
        />
      )}

      {/* Legal / Info / FAQ Modal */}
      {legalTopic && (
        <LegalModal
          topic={legalTopic}
          language={language}
          contactPhone={settings.contactPhone}
          bkashNumber={settings.bkashNumber}
          secondaryBkashNumber={settings.secondaryBkashNumber}
          cms={settings.cms}
          onClose={() => setLegalTopic(null)}
        />
      )}

      {/* Offline Connectivity Banner */}
      <OfflineIndicator language={language} />
    </div>
  );
}
