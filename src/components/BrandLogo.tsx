import React, { useState } from 'react';
import { GENERATED_ASSETS } from '../constants/quotes';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showSubtitle = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const boxDims =
    size === 'sm'
      ? 'w-8 h-8 rounded-lg'
      : size === 'lg'
      ? 'w-14 h-14 rounded-2xl'
      : 'w-10 h-10 rounded-xl';

  const textDims =
    size === 'sm'
      ? 'text-base'
      : size === 'lg'
      ? 'text-2xl'
      : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <div
        className={`${boxDims} bg-[#080D1A] border border-[#00E5FF]/40 overflow-hidden flex items-center justify-center shrink-0 shadow-sm shadow-[#00E5FF]/10`}
      >
        {!imgFailed ? (
          <img
            src={GENERATED_ASSETS.logoMaSquared}
            alt="MA² Logo"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <span className="font-display font-extrabold text-xs tracking-tight text-[#00E5FF]">
            MA<sup className="text-[#F59E0B] text-[9px]">2</sup>
          </span>
        )}
      </div>

      <div className="flex flex-col text-left">
        <span
          className={`${textDims} font-extrabold font-display tracking-tight text-white leading-none whitespace-nowrap`}
        >
          MA<sup className="text-[#00E5FF] text-[0.65em] font-mono ml-0.5">2</sup>
        </span>
        {showSubtitle && (
          <span className="text-[10px] font-mono text-[#94A3B8] tracking-wider mt-0.5 whitespace-nowrap">
            ELITE STUDY MARATHON
          </span>
        )}
      </div>
    </div>
  );
};
