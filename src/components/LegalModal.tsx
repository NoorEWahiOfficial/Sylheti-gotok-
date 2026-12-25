import { X } from 'lucide-react';
import type { CmsContent, Language } from '../lib/types';

export type LegalTopic = 'privacy' | 'terms' | 'about' | 'faq' | 'free-tech';

interface LegalModalProps {
  topic: LegalTopic;
  language: Language;
  contactPhone: string;
  bkashNumber: string;
  secondaryBkashNumber?: string;
  cms?: CmsContent;
  onClose: () => void;
}

export function LegalModal({
  topic,
  language,
  contactPhone,
  bkashNumber,
  secondaryBkashNumber,
  cms,
  onClose,
}: LegalModalProps) {
  const bn = language === 'bn';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3A0A14]/60 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-white frame-wedding p-6 sm:p-8 shadow-2xl">
        <button
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 p-2 rounded-full text-[#5C4B4F] hover:bg-[#9E1B32]/10 hover:text-[#9E1B32] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {topic === 'about' && (
          <div className="space-y-4 text-[15px] leading-relaxed text-[#1F1517]">
            <h2 className="text-2xl font-bold text-[#9E1B32]" style={{ fontFamily: 'var(--font-display)' }}>
              {bn ? 'আমাদের সম্পর্কে — SYLHETI GHOTOK' : 'About Us — SYLHETI GHOTOK'}
            </h2>
            <p className="whitespace-pre-line">
              {bn
                ? cms?.aboutBn ||
                  'সিলেটি ঘটক (SYLHETI GHOTOK) একটি বিশ্বস্ত, পারিবারিক ও সম্পূর্ণ গোপনীয় ডিজিটাল ঘটকালি এবং বৈবাহিক ব্যবস্থাপনা প্ল্যাটফর্ম।'
                : cms?.aboutEn ||
                  'SYLHETI GHOTOK is a trusted, private, family-oriented digital matrimonial and matchmaking platform managed by one dedicated Owner Ghotok.'}
            </p>
            <div className="rounded-xl bg-[#FDFBF8] border border-[#C4932E]/35 p-4 text-sm text-[#5C4B4F]">
              {bn ? cms?.supportInfoBn || `সহায়তা ও যোগাযোগ: ${contactPhone}` : cms?.supportInfoEn || `Support & Contact: ${contactPhone}`}
            </div>
          </div>
        )}

        {topic === 'privacy' && (
          <div className="space-y-4 text-[15px] leading-relaxed text-[#1F1517]">
            <h2 className="text-2xl font-bold text-[#9E1B32]" style={{ fontFamily: 'var(--font-display)' }}>
              {bn ? 'গোপনীয়তা নীতি (Privacy Policy)' : 'Privacy Policy'}
            </h2>
            <p className="whitespace-pre-line">
              {bn
                ? cms?.privacyBn ||
                  'সকল বায়োডাটা, ফোন নম্বর, ছবি ও সিভি সম্পূর্ণ গোপনীয়ভাবে সংরক্ষিত থাকে। উভয় পরিবারের স্পষ্ট সম্মতি ছাড়া কোনো ব্যক্তিগত তথ্য শেয়ার করা হয় না।'
                : cms?.privacyEn ||
                  'All biodatas, phone numbers, photos, and CVs remain strictly private. No personal contact information is ever shared without mutual consent and Owner approval.'}
            </p>
          </div>
        )}

        {topic === 'terms' && (
          <div className="space-y-4 text-[15px] leading-relaxed text-[#1F1517]">
            <h2 className="text-2xl font-bold text-[#9E1B32]" style={{ fontFamily: 'var(--font-display)' }}>
              {bn ? 'শর্তাবলী (Terms & Conditions)' : 'Terms & Conditions'}
            </h2>
            <p className="whitespace-pre-line">
              {bn
                ? cms?.termsBn ||
                  `শুধুমাত্র ১৮+ প্রাপ্তবয়স্করা নিবন্ধন করতে পারবেন। অফিশিয়াল বিকাশ: ${bkashNumber}। আমরা কোনো বিবাহের নিশ্চয়তা প্রদান করি না।`
                : cms?.termsEn ||
                  `Only adults aged 18+ may register. Official bKash: ${bkashNumber}. We do NOT guarantee marriage.`}
            </p>
            <p className="text-sm text-[#5C4B4F]">
              {bn
                ? `অফিশিয়াল বিকাশ: ${bkashNumber}${secondaryBkashNumber ? ` / ${secondaryBkashNumber}` : ''} · যোগাযোগ: ${contactPhone}`
                : `Official bKash: ${bkashNumber}${secondaryBkashNumber ? ` / ${secondaryBkashNumber}` : ''} · Contact: ${contactPhone}`}
            </p>
          </div>
        )}

        {topic === 'faq' && (
          <div className="space-y-4 text-[15px] leading-relaxed text-[#1F1517]">
            <h2 className="text-2xl font-bold text-[#9E1B32]" style={{ fontFamily: 'var(--font-display)' }}>
              {bn ? 'সাধারণ প্রশ্নোত্তর (Help & FAQ)' : 'Help & FAQ'}
            </h2>
            <div className="space-y-3">
              {(cms?.faqs || []).map((faq) => (
                <div key={faq.id} className="rounded-xl bg-[#FDFBF8] border border-[#C4932E]/35 p-4">
                  <p className="font-bold text-[#9E1B32]">{bn ? faq.questionBn : faq.questionEn}</p>
                  <p className="mt-1.5 text-sm text-[#1F1517]">{bn ? faq.answerBn : faq.answerEn}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {topic === 'free-tech' && (
          <div className="space-y-3.5 text-[15px] leading-relaxed text-[#1F1517]">
            <h2 className="text-2xl font-bold text-[#9E1B32]" style={{ fontFamily: 'var(--font-display)' }}>
              {bn ? 'প্রযুক্তি, পেমেন্ট ও নিরাপত্তা স্বচ্ছতা' : 'Technology, Payments & Security Transparency'}
            </h2>
            <ul className="list-disc pl-5 space-y-2.5 text-sm">
              <li>
                <strong>{bn ? 'স্ব-হোস্টেড ডাটাবেস ও ফাইল স্টোরেজ:' : 'Self-Hosted Database & File Storage:'}</strong>{' '}
                {bn
                  ? 'Node.js, Express, React এবং অ্যাটমিক JSON ডাটাবেস ও প্রাইভেট ডিস্ক আপলোড ব্যবহার করা হয়েছে। মালিক ড্যাশবোর্ড থেকে যেকোনো সময় সম্পূর্ণ JSON ব্যাকআপ ডাউনলোড ও রিস্টোর করা যাবে।'
                  : 'Built on open-source Node.js, Express, React, atomic JSON persistence, and private disk uploads. The Owner can export/restore full JSON backups anytime.'}
              </li>
              <li>
                <strong>{bn ? 'বিকাশ পেমেন্ট যাচাই:' : 'bKash Payment Verification:'}</strong>{' '}
                {bn
                  ? 'বর্তমানে নিরাপদ ম্যানুয়াল TrxID যাচাই সক্রিয় (০% গেটওয়ে ফি)। মালিক চাইলে মার্চেন্ট চুক্তি সম্পন্ন হওয়ার পর PGW API মোডে আপগ্রেড করতে পারবেন।'
                  : 'Secure manual TrxID verification is active with zero gateway fees. PGW API mode readiness is built into Settings for when merchant credentials are obtained.'}
              </li>
              <li>
                <strong>{bn ? 'Google / Gmail সাইন-ইন:' : 'Google / Gmail Sign-In:'}</strong>{' '}
                {bn
                  ? 'সার্ভারে GOOGLE_OAUTH_CLIENT_ID সেট করলে Google সাইন-ইন সরাসরি সক্রিয় হবে।'
                  : 'Becomes live when GOOGLE_OAUTH_CLIENT_ID is configured on the server.'}
              </li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
