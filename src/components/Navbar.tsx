import React, { useState } from 'react';
import { ShoppingBag, X, MessageCircle, Globe } from 'lucide-react';
import { StoreSettings } from '../types';
import { buildWhatsAppOrderUrl, safeHexColor } from '../utils/bengali';
import { Lang, UI_COPY, formatCountByLang } from '../utils/i18n';
import { StoreLogo } from './StoreLogo';

interface NavbarProps {
  settings: StoreSettings;
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  cartCount: number;
  onOpenCart: () => void;
  onOpenTrackOrder: () => void;
  onWhatsAppClick: (details: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  settings,
  lang,
  onChangeLang,
  cartCount,
  onOpenCart,
  onOpenTrackOrder,
  onWhatsAppClick,
}) => {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const t = UI_COPY[lang];

  const showBanner =
    !bannerDismissed &&
    Boolean(settings.announcementEnabled) &&
    Boolean(settings.announcementText?.trim());

  const announcementText =
    lang === 'en'
      ? 'Free nationwide delivery on orders over ৳ 5,000 · Official warranty & tech support'
      : settings.announcementText;

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleHeaderWhatsApp = () => {
    const message =
      lang === 'en'
        ? `Hello ${t.brandName}! I would like to inquire about your networking and security products.`
        : `আসসালামু আলাইকুম ${settings.storeName || t.brandName}! আমি আপনার পণ্য সম্পর্কে জানতে চাই।`;
    const url = buildWhatsAppOrderUrl(settings.whatsappNumber, message);
    if (url) {
      onWhatsAppClick('Header WhatsApp');
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const usingImageLogo = settings.logoType === 'image' && Boolean(settings.logoUrl);
  const primaryColor = safeHexColor(settings.primaryColor, '#0B63F6');
  const secondaryColor = safeHexColor(settings.secondaryColor, '#041A47');

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-200/90">
      {showBanner && (
        <div className="text-blue-50 text-[13px]" style={{ backgroundColor: secondaryColor }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4">
            <p className="truncate font-normal tracking-wide">{announcementText}</p>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label={t.dismissNotice}
              className="p-1 text-blue-200/75 hover:text-white transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] sm:h-[78px] flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Seamless transparent logo directly on header background */}
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-offset-4"
          aria-label={settings.storeName || t.brandName}
        >
          <StoreLogo settings={settings} size="md" />
          {!usingImageLogo && (
            <span className="text-xl font-bold tracking-tight text-[#041A47] whitespace-nowrap">
              {lang === 'en' ? t.brandName : settings.storeName || t.brandName}
            </span>
          )}
        </button>

        {/* Zone 2: 4 clean larger single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-8 text-[15px] font-medium text-slate-700">
          <button
            type="button"
            onClick={() => scrollTo('catalog')}
            className="hover:text-[#0B63F6] transition-colors whitespace-nowrap shrink-0"
          >
            {t.navProducts}
          </button>
          <button
            type="button"
            onClick={() => scrollTo('categories')}
            className="hover:text-[#0B63F6] transition-colors whitespace-nowrap shrink-0"
          >
            {t.navCategories}
          </button>
          <button
            type="button"
            onClick={onOpenTrackOrder}
            className="hover:text-[#0B63F6] transition-colors whitespace-nowrap shrink-0"
          >
            {t.navTrack}
          </button>
          <button
            type="button"
            onClick={() => scrollTo('contact')}
            className="hover:text-[#0B63F6] transition-colors whitespace-nowrap shrink-0"
          >
            {t.navContact}
          </button>
        </nav>

        {/* Zone 3: Language Switcher + WhatsApp Contact + Cart */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div
            role="group"
            aria-label="Language switcher"
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200 text-xs sm:text-[13px] font-semibold shrink-0"
          >
            <Globe className="w-3.5 h-3.5 text-slate-500 ml-1.5 mr-0.5 hidden sm:block shrink-0" />
            <button
              type="button"
              onClick={() => onChangeLang('bn')}
              className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap ${
                lang === 'bn'
                  ? 'bg-[#041A47] text-white'
                  : 'text-slate-600 hover:text-[#041A47]'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('en')}
              className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap ${
                lang === 'en'
                  ? 'bg-[#041A47] text-white'
                  : 'text-slate-600 hover:text-[#041A47]'
              }`}
            >
              EN
            </button>
          </div>

          {settings.whatsappNumber && (
            <button
              type="button"
              onClick={handleHeaderWhatsApp}
              title={t.whatsappTitle}
              aria-label={t.whatsappTitle}
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white transition-colors shrink-0"
            >
              <MessageCircle className="w-[18px] h-[18px]" />
            </button>
          )}

          <button
            type="button"
            id="navbar-cart-btn"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 h-10 rounded-lg hover:brightness-110 text-white text-sm font-semibold transition-all whitespace-nowrap shrink-0 tabular-nums"
            style={{ backgroundColor: primaryColor }}
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">{t.navCart}</span>
            <span>({formatCountByLang(cartCount, lang)})</span>
          </button>
        </div>
      </div>
    </header>
  );
};
