import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { CartItem, Category, Order, Product, StoreSettings } from './types';
import { safeHexColor, safeImageUrl } from './utils/bengali';
import {
  LANG_STORAGE_KEY,
  Lang,
  UI_COPY,
  formatCountByLang,
  getCategoryLabel,
  readStoredLang,
} from './utils/i18n';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { CategoryStrip } from './components/CategoryStrip';
import { ProductCatalog } from './components/ProductCatalog';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { OrderTrackModal } from './components/OrderTrackModal';
import { Footer } from './components/Footer';
import { AdminLoginModal } from './components/admin/AdminLoginModal';
import { AdminDashboard } from './components/admin/AdminDashboard';

const CART_STORAGE_KEY = 'wifitechbd_cart';

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'ওয়াইফাই টেক বিডি',
  tagline: 'স্মার্ট নেটওয়ার্কিং ও কম্পিউটার হার্ডওয়্যারের বিশ্বস্ত প্রতিষ্ঠান',
  description:
    'আইএসপি, কর্পোরেট অফিস, বাসা ও গেমিং সেটআপের জন্য ১০০% অরিজিনাল রাউটার, MikroTik ডিভাইস, গিগাবিট সুইচ, Cat6 কেবল, প্যাচ কর্ড, র‍্যাম, SSD/HDD এবং প্রফেশনাল নেটওয়ার্কিং টুলস সারাদেশে দ্রুত ডেলিভারিতে সরবরাহ করি।',
  announcementEnabled: true,
  announcementText:
    '৫,০০০ টাকার বেশি অর্ডারে সারাদেশে ফ্রি ডেলিভারি · প্রতিটি পণ্যে অফিসিয়াল ওয়ারেন্টি ও টেকনিক্যাল সাপোর্ট',
  heroTitle: 'স্মার্ট নেটওয়ার্কিং ও সিকিউরিটি হার্ডওয়্যার',
  heroSubtitle: 'রাউটার, সুইচ, কেবল, র‍্যাম, স্টোরেজ এবং IP/CCTV ক্যামেরা — এক বিশ্বস্ত স্টোরে।',
  heroImageUrl: '/images/hero-wifi-banner.jpg',
  heroBgImageUrl: '/images/hero-wifi-banner.jpg',
  heroShowSideImage: false,
  heroPrimaryCta: 'সকল পণ্য দেখুন',
  logoType: 'image',
  logoUrl: '/images/wifi-tech-bd-logo.png',
  logoText: 'WT',
  phone: '০১৭০০-০০০০০০',
  whatsappNumber: '+8801700000000',
  email: 'support@wifitechbd.com',
  address: 'লেভেল ৪, মাল্টিপ্ল্যান সেন্টার, নিউ এলিফ্যান্ট রোড, ঢাকা-১২০৫',
  businessHours: 'শনি – বৃহস্পতি: সকাল ১০:০০ – রাত ৯:০০',
  deliveryFeeInsideDhakaBDT: 70,
  deliveryFeeOutsideDhakaBDT: 130,
  freeDeliveryThresholdBDT: 5000,
  bkashNumber: '০১৭০০-০০০০০০ (পার্সোনাল)',
  nagadNumber: '০১৭০০-০০০০০০ (পার্সোনাল)',
  bankDetails: 'ডাচ-বাংলা ব্যাংক · হিসাব: ওয়াইফাই টেক বিডি',
  facebookUrl: 'https://www.facebook.com/',
  youtubeUrl: 'https://www.youtube.com/',
  footerCopyright: 'সর্বস্বত্ব সংরক্ষিত।',
};

function readStoredCart(): Array<{ productId: string; quantity: number }> {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry) => ({
        productId: String(entry?.productId || ''),
        quantity: Math.max(1, Math.floor(Number(entry?.quantity) || 1)),
      }))
      .filter((entry) => entry.productId.length > 0);
  } catch {
    return [];
  }
}

function isAdminUrl(): boolean {
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return path === '/admin' || window.location.hash === '#admin' || params.get('admin') === 'true';
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => readStoredLang());
  const t = UI_COPY[lang];

  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => isAdminUrl());
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);

  const [cartEntries, setCartEntries] = useState<Array<{ productId: string; quantity: number }>>(
    () => readStoredCart()
  );

  const [toast, setToast] = useState<string>('');
  const toastTimerRef = useRef<number | null>(null);

  // Admin state — session token is kept strictly in React memory (never localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState('admin');

  const handleChangeLang = useCallback((nextLang: Lang) => {
    setLang(nextLang);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // ignore storage errors
    }
    document.documentElement.lang = nextLang;
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast('');
    }, 2600);
  }, []);

  const fetchStore = useCallback(async () => {
    setLoadError('');
    try {
      const res = await fetch('/api/store');
      if (!res.ok) throw new Error('Failed to load store');
      const data = await res.json();
      if (data.settings) setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
      if (Array.isArray(data.categories)) setCategories(data.categories);
      if (Array.isArray(data.products)) setProducts(data.products);
    } catch {
      setLoadError(t.storeLoadErr);
    } finally {
      setLoading(false);
    }
  }, [t.storeLoadErr]);

  useEffect(() => {
    fetchStore();
  }, [fetchStore]);

  // Track single page view on mount
  useEffect(() => {
    fetch('/api/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'pageview' }),
    }).catch(() => {});
  }, []);

  // Sync browser document title & lang attribute
  useEffect(() => {
    document.documentElement.lang = lang;
    const brand = lang === 'en' ? t.brandName : settings.storeName || t.brandName;
    document.title = `${brand} | ${t.docTitleSuffix}`;
  }, [settings.storeName, lang, t.brandName, t.docTitleSuffix]);

  // Persist non-sensitive UI shopping cart locally
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartEntries));
    } catch {
      // Ignore storage quota errors
    }
  }, [cartEntries]);

  const leaveAdminRoute = useCallback(() => {
    setIsAdminRoute(false);
    window.history.pushState(null, '', '/');
  }, []);

  useEffect(() => {
    const syncRoute = () => setIsAdminRoute(isAdminUrl());

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveProduct(null);
        setCartOpen(false);
        setTrackOpen(false);
      }
    };

    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, getCategoryLabel(c, lang));
    return map;
  }, [categories, lang]);

  const cartItems: CartItem[] = useMemo(() => {
    const productMap = new Map<string, Product>();
    for (const p of products) productMap.set(p.id, p);

    return cartEntries
      .map((entry) => {
        const product = productMap.get(entry.productId);
        if (!product || product.stock <= 0) return null;
        return {
          product,
          quantity: Math.min(product.stock, Math.max(1, entry.quantity)),
        };
      })
      .filter((item): item is CartItem => item !== null);
  }, [cartEntries, products]);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const handleAddToCart = useCallback(
    (product: Product, quantity = 1) => {
      if (product.stock <= 0) return;
      setCartEntries((prev) => {
        const idx = prev.findIndex((i) => i.productId === product.id);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            quantity: Math.min(product.stock, updated[idx].quantity + quantity),
          };
          return updated;
        }
        return [...prev, { productId: product.id, quantity: Math.min(product.stock, quantity) }];
      });
      showToast(`"${product.name}" (${formatCountByLang(quantity, lang)}) ${t.addedToastSuffix}`);
    },
    [showToast, lang, t.addedToastSuffix]
  );

  const handleUpdateQty = useCallback(
    (productId: string, quantity: number) => {
      if (quantity <= 0) {
        setCartEntries((prev) => prev.filter((i) => i.productId !== productId));
        return;
      }
      const product = products.find((p) => p.id === productId);
      const maxStock = product ? product.stock : quantity;
      setCartEntries((prev) =>
        prev.map((i) =>
          i.productId === productId ? { ...i, quantity: Math.min(maxStock, quantity) } : i
        )
      );
    },
    [products]
  );

  const handleRemoveItem = useCallback((productId: string) => {
    setCartEntries((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const handleOrderCreated = useCallback(
    (order: Order) => {
      setCartEntries([]);
      fetchStore();
      showToast(`${t.orderPlacedToastPrefix} ${order.id} ${t.orderPlacedToastSuffix}`);
    },
    [fetchStore, showToast, t.orderPlacedToastPrefix, t.orderPlacedToastSuffix]
  );

  const handleWhatsAppClick = useCallback((details: string) => {
    fetch('/api/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'whatsapp_click', details }),
    }).catch(() => {});
  }, []);

  const handleAdminAuthenticated = useCallback((token: string, username: string) => {
    setAdminToken(token);
    setAdminUsername(username);
  }, []);

  const handleAdminLogout = useCallback(async () => {
    if (adminToken) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    setAdminToken(null);
  }, [adminToken]);

  const scrollToCatalog = () => {
    const el = document.getElementById('catalog');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const globalBgColor = safeHexColor(settings.globalBgColor, '#F3F6FB');
  const globalBgImage = safeImageUrl(settings.globalBgImageUrl);

  // Completely standalone Admin route (/admin or #admin or ?admin=true)
  // Public storefront never renders admin links or modals.
  if (isAdminRoute) {
    if (!adminToken) {
      return (
        <AdminLoginModal
          storeName={settings.storeName}
          onClose={leaveAdminRoute}
          onAuthenticated={handleAdminAuthenticated}
        />
      );
    }
    return (
      <AdminDashboard
        token={adminToken}
        username={adminUsername}
        initialSettings={settings}
        onStoreChanged={fetchStore}
        onClose={leaveAdminRoute}
        onLogout={handleAdminLogout}
      />
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col text-[#0B1933] relative"
      style={{
        backgroundColor: globalBgColor,
        ...(globalBgImage
          ? {
              backgroundImage: `url("${globalBgImage}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundAttachment: 'fixed',
            }
          : {}),
      }}
    >
      <Navbar
        settings={settings}
        lang={lang}
        onChangeLang={handleChangeLang}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        onOpenTrackOrder={() => setTrackOpen(true)}
        onWhatsAppClick={handleWhatsAppClick}
      />

      <main className="flex-1">
        <Hero
          settings={settings}
          lang={lang}
          onExploreClick={scrollToCatalog}
          onTrackOrderClick={() => setTrackOpen(true)}
        />

        {loadError && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-rose-800">{loadError}</p>
              <button
                type="button"
                onClick={fetchStore}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-medium self-start sm:self-auto"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t.retry}</span>
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-44 rounded-2xl bg-slate-200/70 animate-pulse" />
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-80 rounded-2xl bg-slate-200/70 animate-pulse" />
              ))}
            </div>
          </div>
        ) : (
          <>
            <CategoryStrip
              categories={categories}
              products={products}
              lang={lang}
              selectedCategoryId={selectedCategoryId}
              onSelectCategory={setSelectedCategoryId}
            />

            <ProductCatalog
              categories={categories}
              products={products}
              lang={lang}
              selectedCategoryId={selectedCategoryId}
              onSelectCategory={setSelectedCategoryId}
              onViewDetails={setActiveProduct}
              onAddToCart={(product) => handleAddToCart(product, 1)}
            />
          </>
        )}
      </main>

      <Footer
        settings={settings}
        categories={categories}
        lang={lang}
        onSelectCategory={setSelectedCategoryId}
        onOpenTrackOrder={() => setTrackOpen(true)}
        onWhatsAppClick={handleWhatsAppClick}
      />

      {/* Modals & Drawers */}
      <ProductDetailModal
        product={activeProduct}
        categoryName={
          activeProduct ? categoryNameMap.get(activeProduct.categoryId) || t.hardwareFallback : ''
        }
        settings={settings}
        lang={lang}
        onClose={() => setActiveProduct(null)}
        onAddToCart={handleAddToCart}
        onWhatsAppClick={handleWhatsAppClick}
      />

      <CartDrawer
        open={cartOpen}
        items={cartItems}
        settings={settings}
        lang={lang}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onOrderCreated={handleOrderCreated}
        onWhatsAppClick={handleWhatsAppClick}
      />

      <OrderTrackModal open={trackOpen} lang={lang} onClose={() => setTrackOpen(false)} />

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#041A47] text-white text-sm shadow-xl border border-blue-900/60 flex items-center gap-2 max-w-[90vw]"
        >
          <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="truncate">{toast}</span>
        </div>
      )}
    </div>
  );
}
