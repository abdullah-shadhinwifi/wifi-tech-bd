import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Package,
  FolderKanban,
  ShoppingBag,
  Settings,
  LogOut,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { Category, Order, Product, StoreAnalytics, StoreSettings } from '../../types';
import { formatBDT, formatCountBN, formatDateBN, ORDER_STATUS_META } from '../../utils/bengali';
import { StoreLogo } from '../StoreLogo';
import { ProductManager } from './ProductManager';
import { CategoryManager } from './CategoryManager';
import { OrdersManager } from './OrdersManager';
import { StoreSettingsManager } from './StoreSettingsManager';

interface AdminDashboardProps {
  token: string;
  username: string;
  initialSettings: StoreSettings;
  onStoreChanged: () => Promise<void>;
  onClose: () => void;
  onLogout: () => void;
}

type AdminTab = 'overview' | 'products' | 'categories' | 'orders' | 'settings';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  token,
  username,
  initialSettings,
  onStoreChanged,
  onClose,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [settings, setSettings] = useState<StoreSettings>(initialSettings);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [analytics, setAnalytics] = useState<StoreAnalytics>({
    totalVisitors: 0,
    totalOrders: 0,
    whatsappClicks: 0,
    recentActivity: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const fetchOverview = useCallback(async () => {
    setLoadError('');
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setLoadError(data.error || 'অ্যাডমিন ডেটা লোড করা যায়নি।');
        return;
      }
      setSettings(data.settings || initialSettings);
      setCategories(data.categories || []);
      setProducts(data.products || []);
      setOrders(data.orders || []);
      setAnalytics(
        data.analytics || { totalVisitors: 0, totalOrders: 0, whatsappClicks: 0, recentActivity: [] }
      );
    } catch {
      setLoadError('সার্ভারের সাথে সংযোগ করা যায়নি।');
    } finally {
      setLoading(false);
    }
  }, [token, initialSettings, onLogout]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const handleRefreshAll = async () => {
    setRefreshing(true);
    await Promise.all([fetchOverview(), onStoreChanged()]);
    window.setTimeout(() => setRefreshing(false), 300);
  };

  const totalRevenue = orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + (Number(o.totalBDT) || 0), 0);
  const pendingOrdersCount = orders.filter((o) => o.status === 'Pending').length;
  const lowStockProducts = products.filter((p) => p.stock <= 10);

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'ওভারভিউ', icon: LayoutDashboard },
    { id: 'products', label: `পণ্যসমূহ (${formatCountBN(products.length)})`, icon: Package },
    { id: 'categories', label: `ক্যাটাগরি (${formatCountBN(categories.length)})`, icon: FolderKanban },
    { id: 'orders', label: `অর্ডার (${formatCountBN(orders.length)})`, icon: ShoppingBag },
    { id: 'settings', label: 'সাইট সেটিংস', icon: Settings },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-[#F8FAFC] flex flex-col overflow-hidden">
      {/* Top Bar */}
      <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <StoreLogo settings={settings} size="sm" />
          <div className="min-w-0">
            <h1 className="text-base font-bold text-[#0F172A] truncate">
              {settings.storeName || 'ওয়াইফাই টেক বিডি'} — অ্যাডমিন
            </h1>
            <p className="text-[11px] text-slate-500 hidden sm:block truncate">
              লগইন: {username}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefreshAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">রিফ্রেশ</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-medium whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>স্টোর দেখুন</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">লগআউট</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Sidebar / Mobile Tab Bar */}
        <aside className="bg-white border-b md:border-b-0 md:border-r border-slate-200 md:w-60 shrink-0 overflow-x-auto md:overflow-y-auto">
          <nav className="flex md:flex-col p-2 md:p-3 gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors text-left ${
                    active
                      ? 'bg-[#0F172A] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Panel Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-6xl mx-auto">
            {loadError && (
              <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                {loadError}
              </div>
            )}

            {loading ? (
              <div className="py-16 text-center text-sm text-slate-500">তথ্য লোড হচ্ছে...</div>
            ) : (
              <>
                {activeTab === 'overview' && (
                  <div className="space-y-8">
                    <div>
                      <h2 className="text-xl font-bold text-[#0F172A]">স্টোর ওভারভিউ</h2>
                      <p className="text-sm text-slate-600 mt-0.5">
                        বিক্রয়, অর্ডার এবং ইনভেন্টরি স্টকের সারসংক্ষেপ
                      </p>
                    </div>

                    {/* KPI Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="bg-white rounded-xl border border-slate-200 p-5">
                        <p className="text-xs font-medium text-slate-500">মোট অর্ডার মূল্য</p>
                        <p className="text-2xl font-bold text-[#0F172A] mt-2 tabular-nums">
                          {formatBDT(totalRevenue)}
                        </p>
                      </div>

                      <div className="bg-white rounded-xl border border-slate-200 p-5">
                        <p className="text-xs font-medium text-slate-500">মোট অর্ডার</p>
                        <p className="text-2xl font-bold text-[#0F172A] mt-2 tabular-nums">
                          {formatCountBN(orders.length)}টি
                        </p>
                        <p className="text-xs text-amber-700 mt-1 tabular-nums">
                          নতুন অপেক্ষমাণ: {formatCountBN(pendingOrdersCount)}টি
                        </p>
                      </div>

                      <div className="bg-white rounded-xl border border-slate-200 p-5">
                        <p className="text-xs font-medium text-slate-500">সক্রিয় পণ্য</p>
                        <p className="text-2xl font-bold text-[#0F172A] mt-2 tabular-nums">
                          {formatCountBN(products.filter((p) => p.isActive !== false).length)}টি
                        </p>
                        <p className="text-xs text-slate-500 mt-1 tabular-nums">
                          {formatCountBN(categories.length)}টি ক্যাটাগরিতে
                        </p>
                      </div>

                      <div className="bg-white rounded-xl border border-slate-200 p-5">
                        <p className="text-xs font-medium text-slate-500">কম স্টকের পণ্য (≤ ১০)</p>
                        <p className="text-2xl font-bold text-[#0F172A] mt-2 tabular-nums">
                          {formatCountBN(lowStockProducts.length)}টি
                        </p>
                        <p className="text-xs text-slate-500 mt-1 tabular-nums">
                          মোট ভিজিটর: {formatCountBN(analytics.totalVisitors)}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      {/* Recent Orders */}
                      <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <h3 className="text-base font-bold text-[#0F172A]">সাম্প্রতিক অর্ডার</h3>
                          <button
                            type="button"
                            onClick={() => setActiveTab('orders')}
                            className="text-xs font-medium text-[#1D4ED8] hover:underline"
                          >
                            সব দেখুন
                          </button>
                        </div>

                        {orders.length === 0 ? (
                          <p className="text-sm text-slate-500 py-4">এখনও কোনো অর্ডার নেই।</p>
                        ) : (
                          <ul className="divide-y divide-slate-200">
                            {orders.slice(0, 5).map((o) => {
                              const meta = ORDER_STATUS_META[o.status] || ORDER_STATUS_META.Pending;
                              return (
                                <li key={o.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                                  <div className="min-w-0">
                                    <p className="font-semibold text-[#0F172A] truncate">
                                      <span className="font-mono">{o.id}</span> · {o.customerName}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                      {o.district} · {formatDateBN(o.createdAt)} ·{' '}
                                      <span className={meta.colorClass}>{meta.label}</span>
                                    </p>
                                  </div>
                                  <span className="font-bold text-[#0F172A] tabular-nums shrink-0">
                                    {formatBDT(o.totalBDT)}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>

                      {/* Low Stock & Category Distribution */}
                      <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <h3 className="text-base font-bold text-[#0F172A]">কম স্টক সতর্কতা</h3>
                          <button
                            type="button"
                            onClick={() => setActiveTab('products')}
                            className="text-xs font-medium text-[#1D4ED8] hover:underline"
                          >
                            স্টক আপডেট
                          </button>
                        </div>

                        {lowStockProducts.length === 0 ? (
                          <p className="text-sm text-slate-500 py-4">সব পণ্যের স্টক পর্যাপ্ত আছে।</p>
                        ) : (
                          <ul className="divide-y divide-slate-200 text-sm">
                            {lowStockProducts.slice(0, 5).map((p) => (
                              <li key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                                <span className="text-slate-700 truncate">{p.name}</span>
                                <span
                                  className={`font-semibold tabular-nums shrink-0 text-xs ${
                                    p.stock === 0 ? 'text-rose-700' : 'text-amber-700'
                                  }`}
                                >
                                  {formatCountBN(p.stock)} {p.unit}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'products' && (
                  <ProductManager
                    products={products}
                    categories={categories}
                    token={token}
                    onRefresh={handleRefreshAll}
                  />
                )}

                {activeTab === 'categories' && (
                  <CategoryManager
                    categories={categories}
                    products={products}
                    token={token}
                    onRefresh={handleRefreshAll}
                  />
                )}

                {activeTab === 'orders' && (
                  <OrdersManager
                    orders={orders}
                    storeName={settings.storeName}
                    token={token}
                    onRefresh={handleRefreshAll}
                  />
                )}

                {activeTab === 'settings' && (
                  <StoreSettingsManager
                    settings={settings}
                    token={token}
                    onRefresh={handleRefreshAll}
                  />
                )}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
