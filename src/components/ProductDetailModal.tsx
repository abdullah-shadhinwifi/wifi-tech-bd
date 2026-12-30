import React, { useState, useEffect } from 'react';
import { X, Package, Plus, Minus, ShoppingBag, MessageCircle, ShieldCheck } from 'lucide-react';
import { Product, StoreSettings } from '../types';
import { buildWhatsAppOrderUrl, calcDiscountPercent, safeImageUrl } from '../utils/bengali';
import {
  Lang,
  UI_COPY,
  formatCountByLang,
  formatPercentByLang,
  formatPriceByLang,
} from '../utils/i18n';

interface ProductDetailModalProps {
  product: Product | null;
  categoryName: string;
  settings: StoreSettings;
  lang: Lang;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onWhatsAppClick: (details: string) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  categoryName,
  settings,
  lang,
  onClose,
  onAddToCart,
  onWhatsAppClick,
}) => {
  const [selectedImgIdx, setSelectedImgIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [imgFailed, setImgFailed] = useState(false);
  const t = UI_COPY[lang];

  useEffect(() => {
    setSelectedImgIdx(0);
    setQuantity(1);
    setImgFailed(false);
  }, [product?.id]);

  if (!product) return null;

  const images = (product.images || []).map(safeImageUrl).filter(Boolean);
  const activeImg = images[selectedImgIdx] || '';
  const inStock = product.stock > 0;
  const discount = calcDiscountPercent(product.priceBDT, product.compareAtPriceBDT);

  const handleWhatsAppOrder = () => {
    const msg =
      lang === 'en'
        ? `Hello ${t.brandName}! I would like to order:\n• Product: ${product.name}\n• SKU: ${product.sku}\n• Qty: ${quantity}\n• Total: ${formatPriceByLang(product.priceBDT * quantity, 'en')}`
        : `আসসালামু আলাইকুম ${settings.storeName}! আমি এই পণ্যটি অর্ডার করতে চাই:\n• পণ্য: ${product.name}\n• SKU: ${product.sku}\n• পরিমাণ: ${formatCountByLang(quantity, 'bn')} ${product.unit}\n• মোট মূল্য: ${formatPriceByLang(product.priceBDT * quantity, 'bn')}`;
    const url = buildWhatsAppOrderUrl(settings.whatsappNumber, msg);
    if (url) {
      onWhatsAppClick(product.name);
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#041A47]/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl"
      >
        {/* Top bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-white border-b border-slate-200">
          <div className="text-xs text-slate-500 flex items-center gap-2 truncate">
            <span>{categoryName}</span>
            <span aria-hidden="true">/</span>
            <span className="font-mono">{product.sku}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="p-2 rounded-lg text-slate-500 hover:text-[#041A47] hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 p-6 sm:p-8">
          {/* Left Gallery */}
          <div className="md:col-span-6 space-y-3">
            <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#EEF2F8] border border-slate-200">
              {activeImg && !imgFailed ? (
                <img
                  src={activeImg}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                  onError={() => setImgFailed(true)}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                  <Package className="w-12 h-12" />
                  <span className="text-xs text-slate-500">{product.name}</span>
                </div>
              )}
            </div>

            {images.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {images.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setSelectedImgIdx(idx);
                      setImgFailed(false);
                    }}
                    className={`w-16 h-16 rounded-lg overflow-hidden border shrink-0 bg-[#EEF2F8] ${
                      selectedImgIdx === idx ? 'border-[#0B63F6] ring-2 ring-[#0B63F6]/30' : 'border-slate-200'
                    }`}
                  >
                    <img
                      src={src}
                      alt={`${product.name} ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Purchase Module */}
          <div className="md:col-span-6 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                <span className="font-semibold text-[#0B63F6]">{product.brand || t.originalFallback}</span>
                {product.model && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-slate-700 font-medium">{product.model}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{categoryName}</span>
                <span aria-hidden="true">·</span>
                <span className={inStock ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                  {inStock
                    ? `${t.inStock} (${formatCountByLang(product.stock, lang)}${lang === 'bn' ? ` ${product.unit}` : ''})`
                    : t.outOfStock}
                </span>
              </div>

              <h2 className="text-2xl font-bold text-[#041A47] leading-snug">{product.name}</h2>

              <div className="flex items-baseline gap-3 tabular-nums">
                <span className="text-3xl font-bold text-[#041A47]">
                  {formatPriceByLang(product.priceBDT, lang)}
                </span>
                {discount > 0 && product.compareAtPriceBDT ? (
                  <>
                    <span className="text-base text-slate-400 line-through">
                      {formatPriceByLang(product.compareAtPriceBDT, lang)}
                    </span>
                    <span className="text-sm font-semibold text-[#E11D2E]">
                      {formatPercentByLang(discount, lang)} {t.offLabel}
                    </span>
                  </>
                ) : null}
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                {product.description || product.shortDescription}
              </p>

              <div className="flex items-center gap-2 text-xs text-slate-700 py-2.5 border-y border-slate-100">
                <ShieldCheck className="w-4 h-4 text-[#0B63F6] shrink-0" />
                <span>{product.warranty || t.trust3Title}</span>
              </div>
            </div>

            {/* Quantity & Purchase Actions */}
            <div className="space-y-3">
              {inStock && (
                <div className="flex items-center gap-4">
                  <span className="text-sm font-medium text-slate-700">{t.qtyLabel}:</span>
                  <div className="inline-flex items-center border border-slate-200 rounded-xl bg-slate-50">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="w-10 h-10 flex items-center justify-center text-slate-700 hover:bg-slate-200 rounded-l-xl transition-colors"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-12 text-center text-sm font-semibold tabular-nums">
                      {formatCountByLang(quantity, lang)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                      aria-label="Increase quantity"
                      className="w-10 h-10 flex items-center justify-center text-slate-700 hover:bg-slate-200 rounded-r-xl transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {t.totalLabel}: {formatPriceByLang(product.priceBDT * quantity, lang)}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={!inStock}
                  onClick={() => {
                    onAddToCart(product, quantity);
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-[#0B63F6] hover:bg-[#041A47] disabled:bg-slate-200 disabled:text-slate-500 text-white text-sm font-semibold transition-colors"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{inStock ? t.addToCart : t.outOfStock}</span>
                </button>

                {settings.whatsappNumber && (
                  <button
                    type="button"
                    onClick={handleWhatsAppOrder}
                    className="inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-sm font-semibold transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 text-emerald-600" />
                    <span>{t.orderWhatsApp}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Specifications Table */}
        {product.specs && product.specs.length > 0 && (
          <div className="px-6 sm:px-8 pb-8 pt-2">
            <h3 className="text-base font-bold text-[#041A47] mb-3">{t.techSpecs}</h3>
            <div className="border-t border-slate-200 divide-y divide-slate-200">
              {product.specs.map((spec, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-3 py-3 gap-1 sm:gap-4 text-sm"
                >
                  <span className="text-slate-500 font-medium">{spec.label}</span>
                  <span className="sm:col-span-2 text-[#041A47] tabular-nums">{spec.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
