import React, { useState } from 'react';
import { Package } from 'lucide-react';
import { Category, Product } from '../types';
import { safeImageUrl } from '../utils/bengali';
import { Lang, UI_COPY, formatCountByLang, getCategoryLabel } from '../utils/i18n';

interface CategoryStripProps {
  categories: Category[];
  products: Product[];
  lang: Lang;
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
}

const CategoryThumbnail: React.FC<{ imageUrl: string; name: string }> = ({ imageUrl, name }) => {
  const [failed, setFailed] = useState(false);
  const src = safeImageUrl(imageUrl);

  if (!src || failed) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400">
        <Package className="w-8 h-8" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
      onError={() => setFailed(true)}
    />
  );
};

export const CategoryStrip: React.FC<CategoryStripProps> = ({
  categories,
  products,
  lang,
  selectedCategoryId,
  onSelectCategory,
}) => {
  const t = UI_COPY[lang];
  if (categories.length === 0) return null;

  return (
    <section id="categories" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#041A47] tracking-tight">
            {t.categoriesTitle}
          </h2>
          <p className="text-[15px] text-slate-600 mt-1">{t.categoriesSub}</p>
        </div>
        {selectedCategoryId !== 'all' && (
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className="text-sm font-semibold text-[#0B63F6] hover:underline self-start sm:self-auto whitespace-nowrap"
          >
            {t.viewAllCategories}
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {categories.map((cat) => {
          const count = products.filter((p) => p.categoryId === cat.id).length;
          const active = selectedCategoryId === cat.id;
          const label = getCategoryLabel(cat, lang);

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                onSelectCategory(cat.id);
                const el = document.getElementById('catalog');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className={`group text-left rounded-2xl overflow-hidden bg-white border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-blue-950/8 flex flex-col ${
                active
                  ? 'border-[#0B63F6] ring-2 ring-[#0B63F6]/25 shadow-md shadow-blue-950/8'
                  : 'border-slate-200/90 hover:border-blue-300'
              }`}
            >
              <div className="w-full aspect-[4/3] bg-[#EEF2F8] overflow-hidden border-b border-slate-100">
                <CategoryThumbnail imageUrl={cat.imageUrl} name={label} />
              </div>
              <div className="p-3.5 flex-1 flex flex-col justify-between gap-1.5">
                <h3
                  className={`text-[15px] font-semibold leading-snug line-clamp-2 transition-colors ${
                    active ? 'text-[#0B63F6]' : 'text-[#041A47] group-hover:text-[#0B63F6]'
                  }`}
                >
                  {label}
                </h3>
                <p className="text-[13px] text-slate-500 tabular-nums">
                  {formatCountByLang(count, lang)}
                  {t.itemsSuffix}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
