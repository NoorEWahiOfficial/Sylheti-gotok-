import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Language } from '../lib/types';

interface PWAInstallButtonProps {
  language?: Language;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ language = 'bn', className = '' }) => {
  const bn = language === 'bn';
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        onClick={install}
        className={`inline-flex items-center gap-2 rounded-lg bg-[#C4932E] hover:bg-[#E4C16D] px-4 py-2 text-sm font-bold text-[#3A0A14] shadow-sm transition-colors cursor-pointer whitespace-nowrap ${className}`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{bn ? 'অ্যাপ ইনস্টল করুন' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center gap-2 rounded-lg border border-[#E4C16D]/60 bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap ${className}`}
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>{bn ? 'আইফোনে অ্যাপ যোগ করুন' : 'Install on iOS'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3A0A14]/70 backdrop-blur-sm p-4">
            <div className="relative w-full max-w-sm rounded-2xl bg-white frame-wedding p-6 shadow-2xl text-[#1F1517]">
              <button
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close"
                className="absolute top-3.5 right-3.5 p-1.5 rounded-full text-[#5C4B4F] hover:bg-[#9E1B32]/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <h3 className="text-lg font-bold text-[#9E1B32]">
                {bn ? 'iPhone / iPad-এ ইনস্টল করুন' : 'Install on iPhone / iPad'}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#5C4B4F]">
                {bn ? (
                  <>
                    ১. Safari-এর নিচের <strong>Share</strong> বাটনে ট্যাপ করুন।<br />
                    ২. নিচে স্ক্রল করে <strong>Add to Home Screen</strong> নির্বাচন করুন।
                  </>
                ) : (
                  <>
                    1. Tap the <strong>Share</strong> button in the Safari toolbar.<br />
                    2. Scroll down and tap <strong>Add to Home Screen</strong>.
                  </>
                )}
              </p>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-[#9E1B32] hover:bg-[#7C1427] py-2.5 text-sm font-semibold text-white cursor-pointer"
              >
                {bn ? 'বুঝেছি' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
