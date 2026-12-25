import React, { useEffect, useState } from 'react';
import { Package, Megaphone, HeartHandshake, FileEdit, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type {
  AdvertisementItem,
  CmsContent,
  ContactRequestItem,
  FaqItem,
  Language,
  PlatformSettings,
  ServicePackageItem,
  ServiceType,
} from '../lib/types';

interface AdminMonetizationCmsPanelProps {
  mode: 'packages' | 'ads' | 'contact_requests' | 'cms';
  language: Language;
  onSettingsUpdated: () => void;
}

export function AdminMonetizationCmsPanel({
  mode,
  language,
  onSettingsUpdated,
}: AdminMonetizationCmsPanelProps) {
  const bn = language === 'bn';
  const [packages, setPackages] = useState<ServicePackageItem[]>([]);
  const [ads, setAds] = useState<AdvertisementItem[]>([]);
  const [contactRequests, setContactRequests] = useState<ContactRequestItem[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [cms, setCms] = useState<CmsContent | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Package create form
  const [pkgForm, setPkgForm] = useState({
    serviceType: 'featured_service' as ServiceType,
    nameBn: '',
    nameEn: '',
    descriptionBn: '',
    descriptionEn: '',
    priceBdt: 500,
    durationDays: 30,
  });

  // Ad create form
  const [adForm, setAdForm] = useState({
    sponsorName: '',
    titleBn: '',
    titleEn: '',
    bodyBn: '',
    bodyEn: '',
    targetUrl: 'https://',
    placement: 'homepage_banner' as 'homepage_banner' | 'sidebar',
  });

  // New FAQ
  const [faqQBn, setFaqQBn] = useState('');
  const [faqABn, setFaqABn] = useState('');
  const [faqQEn, setFaqQEn] = useState('');
  const [faqAEn, setFaqAEn] = useState('');

  const load = async () => {
    setErr('');
    try {
      if (mode === 'packages') {
        const res = await apiRequest<{ packages: ServicePackageItem[] }>('/api/admin/packages');
        setPackages(res.packages);
      } else if (mode === 'ads') {
        const res = await apiRequest<{ ads: AdvertisementItem[] }>('/api/admin/ads');
        setAds(res.ads);
      } else if (mode === 'contact_requests') {
        const res = await apiRequest<{ requests: ContactRequestItem[] }>('/api/admin/contact-requests');
        setContactRequests(res.requests);
      } else if (mode === 'cms') {
        const res = await apiRequest<{ settings: PlatformSettings }>('/api/admin/settings');
        setSettings(res.settings);
        setCms(res.settings.cms || null);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load');
    }
  };

  useEffect(() => {
    setMsg('');
    load();
  }, [mode]);

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-lg border border-[#C4932E]/45 bg-white text-[15px] text-[#1F1517] focus:border-[#9E1B32]';

  const handleCreatePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await apiRequest('/api/admin/packages', {
        method: 'POST',
        body: JSON.stringify(pkgForm),
      });
      setPkgForm({
        serviceType: 'featured_service',
        nameBn: '',
        nameEn: '',
        descriptionBn: '',
        descriptionEn: '',
        priceBdt: 500,
        durationDays: 30,
      });
      setMsg(bn ? 'নতুন প্যাকেজ সফলভাবে যোগ হয়েছে।' : 'New package created.');
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed');
    }
  };

  const handleCreateAd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await apiRequest('/api/admin/ads', {
        method: 'POST',
        body: JSON.stringify(adForm),
      });
      setAdForm({
        sponsorName: '',
        titleBn: '',
        titleEn: '',
        bodyBn: '',
        bodyEn: '',
        targetUrl: 'https://',
        placement: 'homepage_banner',
      });
      setMsg(bn ? 'স্পন্সর্ড বিজ্ঞাপন প্রকাশিত হয়েছে।' : 'Sponsored ad saved.');
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed');
    }
  };

  const handleSaveCms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cms || !settings) return;
    setErr('');
    setMsg('');
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ cms }),
      });
      setMsg(bn ? 'ওয়েবসাইটের তথ্য ও FAQ সফলভাবে আপডেট হয়েছে।' : 'CMS content and FAQs updated.');
      onSettingsUpdated();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Save failed');
    }
  };

  const addFaq = () => {
    if (!cms || !faqQBn.trim() || !faqABn.trim()) return;
    const item: FaqItem = {
      id: `faq-${Date.now()}`,
      questionBn: faqQBn.trim(),
      questionEn: faqQEn.trim() || faqQBn.trim(),
      answerBn: faqABn.trim(),
      answerEn: faqAEn.trim() || faqABn.trim(),
    };
    setCms({ ...cms, faqs: [...(cms.faqs || []), item] });
    setFaqQBn('');
    setFaqABn('');
    setFaqQEn('');
    setFaqAEn('');
  };

  return (
    <div className="space-y-6">
      {err && <div className="rounded-lg bg-[#9E1B32]/8 border border-[#9E1B32]/30 px-4 py-3 text-sm text-[#7C1427]">{err}</div>}
      {msg && (
        <div className="rounded-lg bg-[#FBF6E9] border border-[#C4932E]/45 px-4 py-3 text-sm text-[#1F1517] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#9E1B32] shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {/* PACKAGES */}
      {mode === 'packages' && (
        <div className="space-y-6">
          <form onSubmit={handleCreatePackage} className="rounded-xl bg-[#FDFBF8] border border-[#C4932E]/40 p-5 space-y-4">
            <h3 className="text-lg font-bold text-[#9E1B32] flex items-center gap-2">
              <Package className="w-5 h-5 text-[#C4932E]" />
              {bn ? 'নতুন সেবা বা ভিআইপি প্যাকেজ তৈরি করুন' : 'Create VIP, Promotion or Service Package'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <select
                value={pkgForm.serviceType}
                onChange={(e) => setPkgForm({ ...pkgForm, serviceType: e.target.value as ServiceType })}
                className={inputCls}
              >
                <option value="vip">VIP Membership</option>
                <option value="promotion">Promoted Profile Listing</option>
                <option value="matching_assist">Dedicated Human Matching Assist</option>
                <option value="featured_service">Featured Service</option>
              </select>
              <input
                type="number"
                required
                min={0}
                value={pkgForm.priceBdt}
                onChange={(e) => setPkgForm({ ...pkgForm, priceBdt: Number(e.target.value) })}
                placeholder="Price (BDT)"
                className={inputCls}
              />
              <input
                type="number"
                required
                min={1}
                value={pkgForm.durationDays}
                onChange={(e) => setPkgForm({ ...pkgForm, durationDays: Number(e.target.value) })}
                placeholder="Duration (Days)"
                className={inputCls}
              />
              <input
                required
                value={pkgForm.nameBn}
                onChange={(e) => setPkgForm({ ...pkgForm, nameBn: e.target.value })}
                placeholder={bn ? 'প্যাকেজের বাংলা নাম' : 'Package Name (Bangla)'}
                className={inputCls}
              />
              <input
                required
                value={pkgForm.nameEn}
                onChange={(e) => setPkgForm({ ...pkgForm, nameEn: e.target.value })}
                placeholder="Package Name (English)"
                className={inputCls}
              />
              <input
                value={pkgForm.descriptionBn}
                onChange={(e) => setPkgForm({ ...pkgForm, descriptionBn: e.target.value })}
                placeholder={bn ? 'সংক্ষিপ্ত বিবরণ (বাংলা)' : 'Short description (Bangla)'}
                className={inputCls}
              />
            </div>
            <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#9E1B32] hover:bg-[#7C1427] text-white text-sm font-semibold cursor-pointer">
              <Plus className="w-4 h-4" />
              {bn ? 'প্যাকেজ যোগ করুন' : 'Add Package'}
            </button>
          </form>

          <div className="space-y-3">
            {packages.map((p) => (
              <div key={p.id} className="rounded-xl border border-[#C4932E]/35 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-[#9E1B32]">
                    {bn ? p.nameBn : p.nameEn} — <span className="font-mono text-[#1F1517]">BDT {p.priceBdt} / {p.durationDays}d</span>
                  </p>
                  <p className="text-xs text-[#5C4B4F] mt-0.5">
                    {p.serviceType} · {p.active ? (bn ? 'সক্রিয়' : 'Active') : (bn ? 'নিষ্ক্রিয়' : 'Hidden')}
                  </p>
                  <p className="text-sm text-[#1F1517] mt-1">{bn ? p.descriptionBn : p.descriptionEn}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={async () => {
                      await apiRequest(`/api/admin/packages/${p.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ active: !p.active }),
                      });
                      load();
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[#C4932E]/50 text-xs font-semibold cursor-pointer"
                  >
                    {p.active ? (bn ? 'লুকিয়ে রাখুন' : 'Disable') : (bn ? 'সক্রিয় করুন' : 'Enable')}
                  </button>
                  <button
                    onClick={async () => {
                      if (!window.confirm(bn ? 'এই প্যাকেজ মুছে ফেলবেন?' : 'Delete this package?')) return;
                      await apiRequest(`/api/admin/packages/${p.id}`, { method: 'DELETE' });
                      load();
                    }}
                    className="p-1.5 rounded-lg border border-[#9E1B32]/35 text-[#9E1B32] cursor-pointer"
                    aria-label="Delete package"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SPONSORED ADS */}
      {mode === 'ads' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateAd} className="rounded-xl bg-[#FDFBF8] border border-[#C4932E]/40 p-5 space-y-4">
            <h3 className="text-lg font-bold text-[#9E1B32] flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-[#C4932E]" />
              {bn ? 'স্পন্সর্ড বিজ্ঞাপন যুক্ত করুন (ব্যক্তিগত তথ্য ছাড়া)' : 'Add Clearly Labeled Sponsored Ad'}
            </h3>
            <p className="text-xs text-[#5C4B4F]">
              {bn
                ? 'সকল বিজ্ঞাপন স্পষ্টভাবে "Sponsored / বিজ্ঞাপন" হিসেবে দেখানো হবে এবং কোনো সদস্যের ব্যক্তিগত তথ্য কখনো শেয়ার করা হবে না।'
                : 'Ads are clearly labeled as Sponsored and never expose private member data.'}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input required value={adForm.sponsorName} onChange={(e) => setAdForm({ ...adForm, sponsorName: e.target.value })} placeholder={bn ? 'স্পন্সরের নাম' : 'Sponsor Name'} className={inputCls} />
              <input required value={adForm.targetUrl} onChange={(e) => setAdForm({ ...adForm, targetUrl: e.target.value })} placeholder="https://example.com" className={inputCls} />
              <input required value={adForm.titleBn} onChange={(e) => setAdForm({ ...adForm, titleBn: e.target.value })} placeholder={bn ? 'শিরোনাম (বাংলা)' : 'Title (Bangla)'} className={inputCls} />
              <input value={adForm.titleEn} onChange={(e) => setAdForm({ ...adForm, titleEn: e.target.value })} placeholder="Title (English)" className={inputCls} />
              <input value={adForm.bodyBn} onChange={(e) => setAdForm({ ...adForm, bodyBn: e.target.value })} placeholder={bn ? 'সংক্ষিপ্ত বার্তা (বাংলা)' : 'Short copy (Bangla)'} className={inputCls} />
              <input value={adForm.bodyEn} onChange={(e) => setAdForm({ ...adForm, bodyEn: e.target.value })} placeholder="Short copy (English)" className={inputCls} />
            </div>
            <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#9E1B32] hover:bg-[#7C1427] text-white text-sm font-semibold cursor-pointer">
              {bn ? 'বিজ্ঞাপন সংরক্ষণ করুন' : 'Publish Sponsored Ad'}
            </button>
          </form>

          <div className="space-y-3">
            {ads.length === 0 ? (
              <p className="text-sm text-[#5C4B4F]">{bn ? 'এখনো কোনো বিজ্ঞাপন যুক্ত করা হয়নি।' : 'No ads configured yet.'}</p>
            ) : (
              ads.map((a) => (
                <div key={a.id} className="rounded-xl border border-[#C4932E]/35 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-[#9E1B32]">
                      [{a.sponsorName}] {bn ? a.titleBn : a.titleEn}
                    </p>
                    <p className="text-xs text-[#5C4B4F] truncate max-w-lg">{a.targetUrl} · {a.active ? 'Active' : 'Paused'}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={async () => {
                        await apiRequest(`/api/admin/ads/${a.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ active: !a.active }),
                        });
                        load();
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[#C4932E]/45 text-xs font-semibold cursor-pointer"
                    >
                      {a.active ? (bn ? 'বন্ধ করুন' : 'Pause') : (bn ? 'চালু করুন' : 'Activate')}
                    </button>
                    <button
                      onClick={async () => {
                        await apiRequest(`/api/admin/ads/${a.id}`, { method: 'DELETE' });
                        load();
                      }}
                      className="p-1.5 rounded-lg border border-[#9E1B32]/35 text-[#9E1B32] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SMART MATCHING CONTACT REQUESTS */}
      {mode === 'contact_requests' && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-[#9E1B32] flex items-center gap-2">
            <HeartHandshake className="w-5 h-5 text-[#C4932E]" />
            {bn ? 'পরিচিতি ও যোগাযোগের অনুরোধসমূহ' : 'Introduction & Contact Requests'}
          </h3>
          {contactRequests.length === 0 ? (
            <p className="text-sm text-[#5C4B4F]">{bn ? 'কোনো নতুন পরিচিতি অনুরোধ নেই।' : 'No contact requests yet.'}</p>
          ) : (
            <div className="space-y-3">
              {contactRequests.map((r) => (
                <div key={r.id} className="rounded-xl border border-[#C4932E]/35 bg-[#FDFBF8] p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-[#9E1B32]">
                      {r.requesterName} ({r.requesterPhone}) → <span className="font-mono text-[#1F1517]">{r.targetProfileCode}</span>
                    </p>
                    <select
                      value={r.status}
                      onChange={async (e) => {
                        await apiRequest(`/api/admin/contact-requests/${r.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: e.target.value }),
                        });
                        load();
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-[#C4932E]/45 bg-white text-xs font-semibold"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Owner Reviewing">Owner Reviewing</option>
                      <option value="Consent Approved">Consent Approved</option>
                      <option value="Declined">Declined</option>
                    </select>
                  </div>
                  {r.message && <p className="text-sm text-[#1F1517]">{r.message}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CMS CONTENT EDITOR */}
      {mode === 'cms' && cms && (
        <form onSubmit={handleSaveCms} className="space-y-5">
          <h3 className="text-lg font-bold text-[#9E1B32] flex items-center gap-2">
            <FileEdit className="w-5 h-5 text-[#C4932E]" />
            {bn ? 'ওয়েবসাইটের লেখা, নীতিমালা ও FAQ সম্পাদনা' : 'Website Content, Policies & FAQ Editor'}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold mb-1">{bn ? 'হোমপেজ শিরোনাম (বাংলা)' : 'Hero Title (Bangla)'}</label>
              <input value={cms.heroTitleBn} onChange={(e) => setCms({ ...cms, heroTitleBn: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">Hero Title (English)</label>
              <input value={cms.heroTitleEn} onChange={(e) => setCms({ ...cms, heroTitleEn: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">{bn ? 'হোমপেজ উপ-শিরোনাম (বাংলা)' : 'Hero Subtitle (Bangla)'}</label>
              <textarea rows={2} value={cms.heroSubtitleBn} onChange={(e) => setCms({ ...cms, heroSubtitleBn: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">Hero Subtitle (English)</label>
              <textarea rows={2} value={cms.heroSubtitleEn} onChange={(e) => setCms({ ...cms, heroSubtitleEn: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">{bn ? 'আমাদের সম্পর্কে (বাংলা)' : 'About Us (Bangla)'}</label>
              <textarea rows={3} value={cms.aboutBn} onChange={(e) => setCms({ ...cms, aboutBn: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">About Us (English)</label>
              <textarea rows={3} value={cms.aboutEn} onChange={(e) => setCms({ ...cms, aboutEn: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">{bn ? 'গোপনীয়তা নীতি (বাংলা)' : 'Privacy Policy (Bangla)'}</label>
              <textarea rows={3} value={cms.privacyBn} onChange={(e) => setCms({ ...cms, privacyBn: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">Privacy Policy (English)</label>
              <textarea rows={3} value={cms.privacyEn} onChange={(e) => setCms({ ...cms, privacyEn: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">{bn ? 'শর্তাবলী (বাংলা)' : 'Terms & Conditions (Bangla)'}</label>
              <textarea rows={3} value={cms.termsBn} onChange={(e) => setCms({ ...cms, termsBn: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">Terms & Conditions (English)</label>
              <textarea rows={3} value={cms.termsEn} onChange={(e) => setCms({ ...cms, termsEn: e.target.value })} className={inputCls} />
            </div>
          </div>

          {/* FAQ Editor */}
          <div className="pt-4 border-t border-[#C4932E]/30 space-y-3">
            <h4 className="font-bold text-[#9E1B32]">{bn ? 'সাধারণ প্রশ্নোত্তর (FAQ)' : 'Help & FAQ Items'}</h4>
            {(cms.faqs || []).map((f) => (
              <div key={f.id} className="rounded-lg bg-[#FDFBF8] border border-[#C4932E]/30 p-3 flex justify-between gap-3">
                <div className="text-sm">
                  <p className="font-bold text-[#9E1B32]">{f.questionBn}</p>
                  <p className="text-[#1F1517] mt-0.5">{f.answerBn}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setCms({ ...cms, faqs: cms.faqs.filter((x) => x.id !== f.id) })}
                  className="text-[#9E1B32] cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <input value={faqQBn} onChange={(e) => setFaqQBn(e.target.value)} placeholder={bn ? 'নতুন প্রশ্ন (বাংলা)' : 'New Question (Bangla)'} className={inputCls} />
              <input value={faqQEn} onChange={(e) => setFaqQEn(e.target.value)} placeholder="New Question (English)" className={inputCls} />
              <input value={faqABn} onChange={(e) => setFaqABn(e.target.value)} placeholder={bn ? 'উত্তর (বাংলা)' : 'Answer (Bangla)'} className={inputCls} />
              <input value={faqAEn} onChange={(e) => setFaqAEn(e.target.value)} placeholder="Answer (English)" className={inputCls} />
            </div>
            <button type="button" onClick={addFaq} className="px-4 py-2 rounded-lg border border-[#C4932E] text-[#7C1427] text-sm font-semibold cursor-pointer">
              + {bn ? 'FAQ যোগ করুন' : 'Add FAQ Item'}
            </button>
          </div>

          <button type="submit" className="px-6 py-3 rounded-lg bg-[#9E1B32] hover:bg-[#7C1427] text-white font-semibold cursor-pointer">
            {bn ? 'সব পরিবর্তন সংরক্ষণ করুন' : 'Save Website Content'}
          </button>
        </form>
      )}
    </div>
  );
}
