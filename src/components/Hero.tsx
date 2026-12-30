import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  Router,
  ShieldCheck,
  Truck,
  CreditCard,
  BadgeCheck,
  PackageSearch,
} from 'lucide-react';
import { StoreSettings } from '../types';
import { safeHexColor, safeImageUrl } from '../utils/bengali';
import { Lang, UI_COPY, formatPriceByLang } from '../utils/i18n';

interface HeroProps {
  settings: StoreSettings;
  lang: Lang;
  onExploreClick: () => void;
  onTrackOrderClick: () => void;
}

const TRUST_ICONS = [Truck, CreditCard, ShieldCheck, BadgeCheck];

export const Hero: React.FC<HeroProps> = ({
  settings,
  lang,
  onExploreClick,
  onTrackOrderClick,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [bgImgFailed, setBgImgFailed] = useState(false);
  const t = UI_COPY[lang];

  const heroSrc = safeImageUrl(settings.heroImageUrl) || '/images/hero-wifi-banner.jpg';
  const heroBgSrc = safeImageUrl(settings.heroBgImageUrl);
  const bgStart = safeHexColor(settings.heroBgColor, '#041A47');
  const bgEnd = safeHexColor(settings.heroBgColorEnd, '#093E9E');
  const textColor = safeHexColor(settings.heroTextColor, '#FFFFFF');
  const primaryColor = safeHexColor(settings.primaryColor, '#0B63F6');
  const showSideImage = settings.heroShowSideImage === true;

  useEffect(() => {
    setImgFailed(false);
  }, [settings.heroImageUrl]);

  useEffect(() => {
    setBgImgFailed(false);
  }, [settings.heroBgImageUrl]);

  const freeThreshold = Number(settings.freeDeliveryThresholdBDT) || 0;
  const headline =
    lang === 'en'
      ? settings.heroTitleEn?.trim() || t.heroTitleDefault
      : settings.heroTitle || t.heroTitleDefault;
  const subtitle =
    lang === 'en'
      ? settings.heroSubtitleEn?.trim() || t.heroSubtitleDefault
      : settings.heroSubtitle || t.heroSubtitleDefault;
  const primaryCta =
    lang === 'en'
      ? settings.heroPrimaryCtaEn?.trim() || t.heroCtaPrimary
      : settings.heroPrimaryCta || t.heroCtaPrimary;
  const secondaryCta =
    lang === 'en'
      ? settings.heroSecondaryCtaEn?.trim() || t.heroCtaSecondary
      : settings.heroSecondaryCta || t.heroCtaSecondary;

  const defaultTrust = [
    {
      title: t.trust1Title,
      subtitle:
        freeThreshold > 0
          ? `${formatPriceByLang(freeThreshold, lang)}+ ${t.trust1FreeSuffix}`
          : `${t.trust1Inside} ${formatPriceByLang(settings.deliveryFeeInsideDhakaBDT, lang)} · ${t.trust1Outside} ${formatPriceByLang(settings.deliveryFeeOutsideDhakaBDT, lang)}`,
    },
    { title: t.trust2Title, subtitle: t.trust2Sub },
    { title: t.trust3Title, subtitle: t.trust3Sub },
    { title: t.trust4Title, subtitle: t.trust4Sub },
  ];

  const trustCards = defaultTrust.map((fallback, idx) => {
    const custom = settings.trustItems?.[idx];
    if (!custom) return fallback;
    return {
      title:
        lang === 'en'
          ? custom.titleEn?.trim() || custom.title || fallback.title
          : custom.title || fallback.title,
      subtitle:
        lang === 'en'
          ? custom.subtitleEn?.trim() || custom.subtitle || fallback.subtitle
          : custom.subtitle || fallback.subtitle,
    };
  });

  return (
    <section className="border-b border-slate-200/90 overflow-hidden">
      {/* Fully Admin-Customizable Hero Banner */}
      <div
        className="relative overflow-hidden"
        style={{
          background: `linear-gradient(128deg, ${bgStart} 0%, ${bgEnd} 100%)`,
          color: textColor,
        }}
      >
        {/* Full-bleed Hero background image */}
        {heroBgSrc && !bgImgFailed && (
          <>
            <img
              src={heroBgSrc}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-[76%_52%] sm:object-[72%_52%] lg:object-[center_48%] pointer-events-none"
              onError={() => setBgImgFailed(true)}
            />
            {/* Measured directional scrim: strong contrast behind left copy, clear hardware reveal on right */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none sm:hidden"
              style={{
                background: `linear-gradient(180deg, ${bgStart}EA 0%, ${bgStart}C8 55%, ${bgStart}7A 100%)`,
              }}
            />
            <div
              aria-hidden="true"
              className="hidden sm:block absolute inset-0 pointer-events-none"
              style={{
                background: `linear-gradient(92deg, ${bgStart}ED 0%, ${bgStart}D1 34%, ${bgStart}5C 58%, ${bgStart}12 82%, ${bgStart}00 100%)`,
              }}
            />
          </>
        )}

        {(!heroBgSrc || bgImgFailed) && (
          <div className="hero-grid-overlay absolute inset-0 pointer-events-none" aria-hidden="true" />
        )}

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-[290px] sm:min-h-[340px] lg:min-h-[400px] py-10 sm:py-12 lg:py-14 flex items-center">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center w-full">
            <div className={`${showSideImage ? 'lg:col-span-7' : 'lg:col-span-6 xl:col-span-6'} space-y-4`}>
              <h1
                className="text-3xl sm:text-4xl lg:text-[2.9rem] font-bold leading-[1.18] tracking-tight text-balance drop-shadow-[0_2px_12px_rgba(4,26,71,0.45)]"
                style={{ color: textColor }}
              >
                {headline}
              </h1>

              <p
                className="text-base sm:text-lg leading-relaxed max-w-xl opacity-95 drop-shadow-[0_1px_8px_rgba(4,26,71,0.4)]"
                style={{ color: textColor }}
              >
                {subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onExploreClick}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-white text-[15px] font-semibold transition-all hover:brightness-110 whitespace-nowrap shadow-lg shadow-black/25"
                  style={{ backgroundColor: primaryColor }}
                >
                  <span>{primaryCta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={onTrackOrderClick}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-950/35 hover:bg-slate-950/55 border border-white/30 text-white text-[15px] font-medium transition-colors whitespace-nowrap backdrop-blur-xs"
                >
                  <PackageSearch className="w-4 h-4 opacity-90" />
                  <span>{secondaryCta}</span>
                </button>
              </div>
            </div>

            {showSideImage && (
              <div className="lg:col-span-5">
                <div className="relative w-full aspect-[16/10] max-h-[260px] rounded-2xl overflow-hidden bg-slate-900/40 border border-white/15 shadow-xl shadow-slate-950/35">
                  {!imgFailed ? (
                    <img
                      src={heroSrc}
                      alt={headline}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center"
                      onError={() => setImgFailed(true)}
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-blue-100 gap-2 p-6">
                      <Router className="w-10 h-10 opacity-80" />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Editable 4-Column Trust Strip */}
      <div className="bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/90">
          {trustCards.map((item, idx) => {
            const Icon = TRUST_ICONS[idx] || BadgeCheck;
            return (
              <div key={idx} className="py-4 px-4 lg:first:pl-0 lg:last:pr-0 flex items-center gap-3">
                <Icon className="w-5 h-5 shrink-0" style={{ color: primaryColor }} />
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-[#041A47] leading-tight truncate">
                    {item.title}
                  </p>
                  <p className="text-[13px] text-slate-600 mt-0.5 tabular-nums truncate">
                    {item.subtitle}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
