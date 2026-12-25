import { useState } from 'react';
import { ASSETS } from '../lib/i18n';

export function BrandLogo({ size = 42 }: { size?: number }) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-full bg-[#9E1B32] border border-[#C4932E] flex items-center justify-center text-[#E4C16D] font-serif font-bold shrink-0"
      >
        SG
      </div>
    );
  }

  return (
    <img
      src={ASSETS.redGoldCrest}
      alt="SYLHETI GHOTOK emblem"
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      style={{ width: size, height: size }}
      className="rounded-full object-cover border border-[#C4932E]/90 shadow-sm shrink-0"
    />
  );
}

export function OrnamentalDivider({ light = false }: { light?: boolean }) {
  const stroke = light ? '#E4C16D' : '#C4932E';
  return (
    <div className="flex items-center justify-center gap-3 my-4" aria-hidden="true">
      <div className={`h-px flex-1 max-w-[110px] ${light ? 'bg-[#E4C16D]/45' : 'bg-[#C4932E]/45'}`} />
      <svg width="28" height="18" viewBox="0 0 28 18" fill="none">
        <path
          d="M14 1L17.5 9L14 17L10.5 9L14 1Z"
          stroke={stroke}
          strokeWidth="1.2"
          fill={light ? 'rgba(228,193,109,0.22)' : 'rgba(158,27,50,0.14)'}
        />
        <circle cx="4.5" cy="9" r="2" fill={stroke} opacity="0.75" />
        <circle cx="23.5" cy="9" r="2" fill={stroke} opacity="0.75" />
      </svg>
      <div className={`h-px flex-1 max-w-[110px] ${light ? 'bg-[#E4C16D]/45' : 'bg-[#C4932E]/45'}`} />
    </div>
  );
}
