import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import type { Language } from '../lib/types';

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleNativeNet = (e: Event) => {
      const connected = (e as CustomEvent<{ connected?: boolean }>).detail?.connected;
      if (typeof connected === 'boolean') setIsOnline(connected);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('sg-network-change', handleNativeNet);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('sg-network-change', handleNativeNet);
    };
  }, []);

  return isOnline;
}

export const OfflineIndicator: React.FC<{ language?: Language }> = ({ language = 'bn' }) => {
  const isOnline = useOnlineStatus();
  const bn = language === 'bn';

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#7C1427] border border-[#E4C16D]/60 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-4 h-4 text-[#E4C16D] shrink-0" />
      <span>
        {bn ? 'অফলাইন মোড — সংরক্ষিত তথ্য দেখানো হচ্ছে' : 'Offline Mode — Showing cached content'}
      </span>
    </div>
  );
};
