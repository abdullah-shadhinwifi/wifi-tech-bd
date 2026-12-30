import React, { useState, useEffect } from 'react';
import { StoreSettings } from '../types';
import { safeImageUrl } from '../utils/bengali';

interface StoreLogoProps {
  settings: Pick<StoreSettings, 'storeName' | 'logoType' | 'logoUrl' | 'logoText'>;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const BADGE_SIZES: Record<NonNullable<StoreLogoProps['size']>, string> = {
  sm: 'w-9 h-9 text-xs rounded-lg',
  md: 'w-10 h-10 text-sm rounded-lg',
  lg: 'w-12 h-12 text-base rounded-xl',
};

const IMG_HEIGHTS: Record<NonNullable<StoreLogoProps['size']>, string> = {
  sm: 'h-9 sm:h-10',
  md: 'h-11 sm:h-12',
  lg: 'h-14',
};

export function getStoreInitials(storeName?: string, logoText?: string): string {
  const custom = (logoText || '').trim();
  if (custom) return custom.slice(0, 3).toUpperCase();
  const clean = (storeName || '').trim();
  if (!clean) return 'WT';
  return 'WT';
}

export const StoreLogo: React.FC<StoreLogoProps> = ({
  settings,
  size = 'md',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const validUrl = safeImageUrl(settings.logoUrl);
  const useImage = settings.logoType === 'image' && Boolean(validUrl) && !imgFailed;

  useEffect(() => {
    setImgFailed(false);
  }, [settings.logoUrl, settings.logoType]);

  if (useImage) {
    return (
      <img
        src={validUrl}
        alt={settings.storeName || 'Wi-Fi Tech BD'}
        referrerPolicy="no-referrer"
        className={`w-auto max-w-[165px] object-contain shrink-0 select-none ${IMG_HEIGHTS[size]} ${className}`}
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <div
      className={`shrink-0 flex items-center justify-center bg-[#0B63F6] text-white font-semibold tracking-tight select-none ${BADGE_SIZES[size]} ${className}`}
      style={{ fontFamily: 'var(--font-mono)' }}
      aria-hidden="true"
    >
      {getStoreInitials(settings.storeName, settings.logoText)}
    </div>
  );
};
