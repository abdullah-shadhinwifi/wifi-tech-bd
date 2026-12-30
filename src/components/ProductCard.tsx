import React, { useState, useEffect } from 'react';
import { Package, ShoppingBag, Check } from 'lucide-react';
import { Product } from '../types';
import { calcDiscountPercent, safeImageUrl } from '../utils/bengali';
import { Lang, UI_COPY, formatPercentByLang, formatPriceByLang } from '../utils/i18n';

interface ProductCardProps {
  product: Product;
  categoryName: string;
  lang: Lang;
  onViewDetails: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  categoryName,
  lang,
  onViewDetails,
  onAddToCart,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const t = UI_COPY[lang];

  const imgSrc = safeImageUrl(product.images?.[0]);
  const discount = calcDiscountPercent(product.priceBDT, product.compareAtPriceBDT);
  const inStock = product.stock > 0;

  useEffect(() => {
    setImgFailed(false);
  }, [imgSrc]);

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!inStock) return;
    onAddToCart(product);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article
      onClick={() => onViewDetails(product)}
      className="group bg-white rounded-2xl border border-slate-200/90 hover:border-blue-300 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-blue-950/8 flex flex-col overflow-hidden cursor-pointer"
    >
      {/* Clean 4:3 Studio Product Image */}
      <div className="relative aspect-[4/3] w-full bg-[#EEF2F8] overflow-hidden border-b border-slate-100">
        {imgSrc && !imgFailed ? (
          <img
            src={imgSrc}
            alt={product.name}
            referrerPolicy="no-referrer"
            loading="lazy"
            className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2 p-4">
            <Package className="w-10 h-10" />
            <span className="text-xs text-slate-500 text-center line-clamp-1">{product.name}</span>
          </div>
        )}
      </div>

      {/* Larger, cleaner card metadata */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[13px] text-slate-500 truncate">
            <span className="font-semibold text-[#0B63F6]">
              {product.brand || t.originalFallback}
            </span>
            {product.model && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-xs text-slate-600">{product.model}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="truncate">{categoryName}</span>
          </div>

          <h3 className="text-[17px] font-semibold text-[#041A47] group-hover:text-[#0B63F6] transition-colors leading-snug line-clamp-2 min-h-[2.9rem]">
            {product.name}
          </h3>

          <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
            {product.shortDescription}
          </p>
        </div>

        {/* Price & Action */}
        <div className="pt-3.5 border-t border-slate-100 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2.5 tabular-nums">
              <span className="text-xl font-bold text-[#041A47]">
                {formatPriceByLang(product.priceBDT, lang)}
              </span>
              {discount > 0 && product.compareAtPriceBDT ? (
                <span className="text-sm text-slate-400 line-through">
                  {formatPriceByLang(product.compareAtPriceBDT, lang)}
                </span>
              ) : null}
            </div>

            <span
              className={`text-[13px] font-semibold whitespace-nowrap ${
                inStock
                  ? discount > 0
                    ? 'text-[#E11D2E]'
                    : 'text-emerald-700'
                  : 'text-rose-700'
              }`}
            >
              {inStock
                ? discount > 0
                  ? `${formatPercentByLang(discount, lang)} ${t.offLabel}`
                  : t.inStock
                : t.outOfStock}
            </span>
          </div>

          <button
            type="button"
            disabled={!inStock}
            onClick={handleAdd}
            className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-[15px] font-semibold transition-colors whitespace-nowrap ${
              !inStock
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : justAdded
                ? 'bg-emerald-600 text-white'
                : 'bg-[#0B63F6] hover:bg-[#041A47] text-white'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="w-4 h-4 shrink-0" />
                <span>{t.addedToCart}</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span>{inStock ? t.addToCart : t.outOfStock}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
};
