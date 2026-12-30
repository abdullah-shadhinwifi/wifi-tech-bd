import React from 'react';
import { Mail, MapPin, Phone, Clock, MessageCircle, Facebook, Youtube } from 'lucide-react';
import { Category, StoreSettings } from '../types';
import { buildWhatsAppOrderUrl, safeHexColor, safeImageUrl } from '../utils/bengali';
import { Lang, UI_COPY, getCategoryLabel } from '../utils/i18n';

interface FooterProps {
  settings: StoreSettings;
  categories: Category[];
  lang: Lang;
  onSelectCategory: (categoryId: string) => void;
  onOpenTrackOrder: () => void;
  onWhatsAppClick: (details: string) => void;
}

export const Footer: React.FC<FooterProps> = ({
  settings,
  categories,
  lang,
  onSelectCategory,
  onOpenTrackOrder,
  onWhatsAppClick,
}) => {
  const t = UI_COPY[lang];
  const fbUrl = safeImageUrl(settings.facebookUrl) || 'https://www.facebook.com/';
  const ytUrl = safeImageUrl(settings.youtubeUrl) || 'https://www.youtube.com/';

  const handleWhatsApp = () => {
    const msg =
      lang === 'en'
        ? `Hello ${t.brandName}! I would like to know more about your products.`
        : `আসসালামু আলাইকুম ${settings.storeName || t.brandName}! আমি কিছু পণ্য সম্পর্কে জানতে চাই।`;
    const url = buildWhatsAppOrderUrl(settings.whatsappNumber, msg);
    if (url) {
      onWhatsAppClick('Footer WhatsApp');
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const secondaryColor = safeHexColor(settings.secondaryColor, '#041A47');

  return (
    <footer
      id="contact"
      className="text-blue-100/80 border-t border-white/10 mt-10"
      style={{ backgroundColor: secondaryColor }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* Brand Column (clean text wordmark — image logo stays exclusively at top navbar) */}
          <div className="lg:col-span-4 space-y-4">
            <h2 className="text-2xl font-bold text-white tracking-tight">
              {lang === 'en' ? t.brandName : settings.storeName || t.brandName}
            </h2>

            <p className="text-[15px] text-blue-100/75 leading-relaxed max-w-sm">
              {lang === 'en'
                ? 'Trusted supplier of genuine routers, Gigabit PoE switches, Cat6 cables, RAM, SSD/HDD storage, and IP/CCTV cameras across Bangladesh.'
                : settings.description}
            </p>

            {/* Social Icons: Facebook & YouTube + WhatsApp */}
            <div className="pt-1 space-y-2.5">
              <p className="text-xs font-semibold text-sky-300 uppercase tracking-wider">
                {t.footerFollow}
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                {settings.whatsappNumber && (
                  <button
                    type="button"
                    onClick={handleWhatsApp}
                    aria-label="WhatsApp"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp</span>
                  </button>
                )}

                <a
                  href={fbUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1877F2] hover:bg-[#1565D8] text-white text-sm font-semibold transition-colors"
                >
                  <Facebook className="w-4 h-4" />
                  <span>Facebook</span>
                </a>

                <a
                  href={ytUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="YouTube"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E11D2E] hover:bg-[#C1121F] text-white text-sm font-semibold transition-colors"
                >
                  <Youtube className="w-4 h-4" />
                  <span>YouTube</span>
                </a>
              </div>
            </div>
          </div>

          {/* Categories Column */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-base font-semibold text-white">{t.footerCats}</h3>
            <ul className="space-y-2.5 text-[15px] text-blue-100/75">
              {categories.slice(0, 6).map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCategory(cat.id);
                      const el = document.getElementById('catalog');
                      if (el) el.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="hover:text-sky-300 transition-colors text-left"
                  >
                    {getCategoryLabel(cat, lang)}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Column */}
          <div className="lg:col-span-5 space-y-3">
            <h3 className="text-base font-semibold text-white">{t.footerContact}</h3>
            <ul className="space-y-3 text-[15px] text-blue-100/80">
              {settings.address && (
                <li className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-sky-400 shrink-0 mt-1.5" />
                  <span>{settings.address}</span>
                </li>
              )}
              {settings.phone && (
                <li className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>{settings.phone}</span>
                </li>
              )}
              {settings.email && (
                <li className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>{settings.email}</span>
                </li>
              )}
              {settings.businessHours && (
                <li className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>{settings.businessHours}</span>
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* Bottom Copyright & Utility Links */}
        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-blue-200/75">
          <p>
            © {new Date().getFullYear()}{' '}
            {lang === 'en' ? t.brandName : settings.storeName || t.brandName} ·{' '}
            {lang === 'en' ? 'All rights reserved.' : settings.footerCopyright || 'সর্বস্বত্ব সংরক্ষিত।'}
          </p>

          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={onOpenTrackOrder}
              className="hover:text-white transition-colors"
            >
              {t.navTrack}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
