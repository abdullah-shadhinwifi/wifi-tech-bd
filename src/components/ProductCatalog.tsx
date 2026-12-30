import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Category, Product } from '../types';
import { Lang, UI_COPY, formatCountByLang, getCategoryLabel } from '../utils/i18n';
import { ProductCard } from './ProductCard';

interface ProductCatalogProps {
  categories: Category[];
  products: Product[];
  lang: Lang;
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
  onViewDetails: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

type SortKey = 'featured' | 'price_asc' | 'price_desc' | 'newest';

export const ProductCatalog: React.FC<ProductCatalogProps> = ({
  categories,
  products,
  lang,
  selectedCategoryId,
  onSelectCategory,
  onViewDetails,
  onAddToCart,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('featured');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const t = UI_COPY[lang];

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, getCategoryLabel(c, lang));
    return map;
  }, [categories, lang]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = products.filter((p) => {
      if (selectedCategoryId !== 'all' && p.categoryId !== selectedCategoryId) return false;
      if (onlyInStock && p.stock <= 0) return false;
      if (q) {
        const hay = [
          p.name,
          p.brand,
          p.model || '',
          p.sku,
          p.shortDescription,
          categoryNameMap.get(p.categoryId) || '',
          ...(p.specs || []).map((s) => `${s.label} ${s.value}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return a.priceBDT - b.priceBDT;
      if (sortBy === 'price_desc') return b.priceBDT - a.priceBDT;
      if (sortBy === 'newest') {
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      }
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return 0;
    });
  }, [products, selectedCategoryId, onlyInStock, searchQuery, sortBy, categoryNameMap]);

  const hasFilters = selectedCategoryId !== 'all' || onlyInStock || searchQuery.trim().length > 0;

  const resetFilters = () => {
    onSelectCategory('all');
    setOnlyInStock(false);
    setSearchQuery('');
    setSortBy('featured');
  };

  return (
    <section id="catalog" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#041A47] tracking-tight">
            {selectedCategoryId === 'all'
              ? t.catalogTitleAll
              : categoryNameMap.get(selectedCategoryId) || t.navProducts}
          </h2>
          <p className="text-[15px] text-slate-600 mt-1 tabular-nums">
            {t.catalogSubPrefix} {formatCountByLang(filteredProducts.length, lang)}
            {t.catalogSubSuffix}
          </p>
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
              className="w-full h-11 pl-10 pr-9 rounded-xl bg-white border border-slate-200 text-[15px] text-[#041A47] placeholder:text-slate-400 focus:outline-none focus:border-[#0B63F6]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t.searchClear}
                className="p-1 text-slate-400 hover:text-slate-700 absolute right-2.5 top-1/2 -translate-y-1/2"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-slate-500 shrink-0 hidden sm:block" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Sort products"
              className="h-11 px-3.5 rounded-xl bg-white border border-slate-200 text-[15px] text-[#041A47] focus:outline-none focus:border-[#0B63F6]"
            >
              <option value="featured">{t.sortFeatured}</option>
              <option value="price_asc">{t.sortPriceAsc}</option>
              <option value="price_desc">{t.sortPriceDesc}</option>
              <option value="newest">{t.sortNewest}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Category Filter Bar + Stock Toggle */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 mb-8 border-b border-slate-200/90">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className={`px-4 py-2 rounded-xl text-[15px] font-medium whitespace-nowrap shrink-0 transition-colors ${
              selectedCategoryId === 'all'
                ? 'bg-[#041A47] text-white'
                : 'bg-white border border-slate-200/90 text-slate-700 hover:border-blue-300 hover:text-[#0B63F6]'
            }`}
          >
            {t.allProducts}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`px-4 py-2 rounded-xl text-[15px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                selectedCategoryId === cat.id
                  ? 'bg-[#041A47] text-white'
                  : 'bg-white border border-slate-200/90 text-slate-700 hover:border-blue-300 hover:text-[#0B63F6]'
              }`}
            >
              {getCategoryLabel(cat, lang)}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-[15px] text-slate-700 cursor-pointer select-none whitespace-nowrap shrink-0">
          <input
            type="checkbox"
            checked={onlyInStock}
            onChange={(e) => setOnlyInStock(e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-[#0B63F6] focus:ring-[#0B63F6]"
          />
          <span>{t.onlyInStock}</span>
        </label>
      </div>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-4">
          <h3 className="text-lg font-semibold text-[#041A47]">{t.noProductsTitle}</h3>
          <p className="text-[15px] text-slate-600 max-w-md mx-auto">{t.noProductsSub}</p>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-5 py-2.5 rounded-xl bg-[#0B63F6] hover:bg-[#041A47] text-white text-[15px] font-semibold transition-colors"
            >
              {t.resetFilters}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              categoryName={categoryNameMap.get(product.categoryId) || t.hardwareFallback}
              lang={lang}
              onViewDetails={onViewDetails}
              onAddToCart={onAddToCart}
            />
          ))}
        </div>
      )}
    </section>
  );
};
