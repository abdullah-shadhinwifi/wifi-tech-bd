import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Search, Upload, Package, X } from 'lucide-react';
import { Category, Product, ProductSpec } from '../../types';
import { formatBDT, formatCountBN, safeImageUrl } from '../../utils/bengali';

interface ProductManagerProps {
  products: Product[];
  categories: Category[];
  token: string;
  onRefresh: () => Promise<void>;
}

const IMAGE_PRESETS = [
  { label: 'রাউটার', url: '/images/product-router.jpg' },
  { label: 'সুইচ', url: '/images/product-switch.jpg' },
  { label: 'কেবল ও প্যাচ কর্ড', url: '/images/product-cable.jpg' },
  { label: 'র‍্যাম ও SSD/HDD', url: '/images/product-ram-ssd.jpg' },
  { label: 'ওয়াইফাই টুলস', url: '/images/product-tools.jpg' },
  { label: 'IP/CCTV ক্যামেরা ও NVR/DVR', url: '/images/product-camera.jpg' },
  { label: 'নেটওয়ার্ক সেটআপ', url: '/images/hero-network.jpg' },
];

export const ProductManager: React.FC<ProductManagerProps> = ({
  products,
  categories,
  token,
  onRefresh,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [priceBDT, setPriceBDT] = useState('');
  const [compareAtPriceBDT, setCompareAtPriceBDT] = useState('');
  const [stock, setStock] = useState('10');
  const [warranty, setWarranty] = useState('১ বছর অফিসিয়াল ওয়ারেন্টি');
  const [unit, setUnit] = useState('পিস');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState(IMAGE_PRESETS[0].url);
  const [extraImages, setExtraImages] = useState<string[]>([]);
  const [specs, setSpecs] = useState<ProductSpec[]>([]);
  const [featured, setFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);

  const catMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of categories) m.set(c.id, c.name);
    return m;
  }, [categories]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'all' && p.categoryId !== catFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.brand} ${p.model || ''} ${catMap.get(p.categoryId) || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, catFilter, searchQuery, catMap]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setSku(`WTB-${Math.floor(1000 + Math.random() * 9000)}`);
    setBrand('');
    setModel('');
    setCategoryId(categories[0]?.id || '');
    setPriceBDT('');
    setCompareAtPriceBDT('');
    setStock('10');
    setWarranty('১ বছর অফিসিয়াল ওয়ারেন্টি');
    setUnit('পিস');
    setShortDescription('');
    setDescription('');
    setImageUrl(IMAGE_PRESETS[0].url);
    setExtraImages([]);
    setSpecs([{ label: '', value: '' }]);
    setFeatured(false);
    setIsActive(true);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setSku(p.sku);
    setBrand(p.brand);
    setModel(p.model || '');
    setCategoryId(p.categoryId);
    setPriceBDT(String(p.priceBDT));
    setCompareAtPriceBDT(p.compareAtPriceBDT ? String(p.compareAtPriceBDT) : '');
    setStock(String(p.stock));
    setWarranty(p.warranty);
    setUnit(p.unit || 'পিস');
    setShortDescription(p.shortDescription || '');
    setDescription(p.description || '');
    setImageUrl(p.images?.[0] || IMAGE_PRESETS[0].url);
    setExtraImages(p.images?.slice(1) || []);
    setSpecs(p.specs?.length ? p.specs.map((s) => ({ ...s })) : [{ label: '', value: '' }]);
    setFeatured(Boolean(p.featured));
    setIsActive(p.isActive !== false);
    setError('');
    setModalOpen(true);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError('ছবির সাইজ ৪ MB এর কম হতে হবে।');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
        setError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSpecChange = (idx: number, field: 'label' | 'value', val: string) => {
    setSpecs((prev) => prev.map((s, i) => (i === idx ? { ...s, [field]: val } : s)));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const priceNum = Number(priceBDT);
    if (!name.trim()) {
      setError('পণ্যের নাম লিখুন।');
      return;
    }
    if (!categoryId) {
      setError('একটি ক্যাটাগরি নির্বাচন করুন।');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setError('পণ্যের সঠিক মূল্য (BDT) দিন।');
      return;
    }

    const images = [imageUrl.trim(), ...extraImages.map((x) => x.trim())].filter(Boolean);
    const cleanedSpecs = specs
      .map((s) => ({ label: s.label.trim(), value: s.value.trim() }))
      .filter((s) => s.label && s.value);

    const payload = {
      name: name.trim(),
      sku: sku.trim(),
      brand: brand.trim(),
      model: model.trim(),
      categoryId,
      priceBDT: Math.round(priceNum),
      compareAtPriceBDT: compareAtPriceBDT ? Math.round(Number(compareAtPriceBDT) || 0) : 0,
      stock: Math.max(0, Math.floor(Number(stock) || 0)),
      warranty: warranty.trim(),
      unit: unit.trim() || 'পিস',
      shortDescription: shortDescription.trim(),
      description: description.trim(),
      images,
      specs: cleanedSpecs,
      featured,
      isActive,
    };

    setSaving(true);
    try {
      const url = editing ? `/api/products/${editing.id}` : '/api/products';
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'পণ্য সংরক্ষণ করা যায়নি।');
        return;
      }
      setModalOpen(false);
      setNotice(editing ? 'পণ্য আপডেট হয়েছে।' : 'নতুন পণ্য সফলভাবে যোগ হয়েছে।');
      await onRefresh();
    } catch {
      setError('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/products/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        setError('পণ্য ডিলিট করা যায়নি।');
        return;
      }
      setConfirmDeleteId(null);
      setNotice('পণ্যটি ডিলিট করা হয়েছে।');
      await onRefresh();
    } catch {
      setError('সার্ভার ত্রুটি।');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">পণ্য ব্যবস্থাপনা</h2>
          <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
            মোট {formatCountBN(products.length)}টি পণ্য · সব মূল্য BDT-তে
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>নতুন পণ্য যোগ করুন</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="নাম, SKU বা ব্র্যান্ড দিয়ে খুঁজুন..."
            className="w-full h-10 pl-9 pr-3 rounded-lg bg-white border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
          />
        </div>

        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="h-10 px-3 rounded-lg bg-white border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
        >
          <option value="all">সব ক্যাটাগরি</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          {notice}
        </div>
      )}
      {error && !modalOpen && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Product Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <th className="py-3 px-4">পণ্য</th>
              <th className="py-3 px-4">ক্যাটাগরি</th>
              <th className="py-3 px-4 text-right">মূল্য (BDT)</th>
              <th className="py-3 px-4 text-right">স্টক</th>
              <th className="py-3 px-4">অবস্থা</th>
              <th className="py-3 px-4 text-right">অ্যাকশন</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-500 text-sm">
                  কোনো পণ্য পাওয়া যায়নি।
                </td>
              </tr>
            ) : (
              filtered.map((p) => {
                const thumb = safeImageUrl(p.images?.[0]);
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-[220px]">
                        <div className="w-11 h-11 rounded-lg bg-[#F1F5F9] border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Package className="w-5 h-5 text-slate-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0F172A] truncate max-w-[280px]">{p.name}</p>
                          <p className="text-xs text-slate-500 truncate">
                            {p.brand || 'অরিজিনাল'} · <span className="font-mono">{p.sku}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap text-xs">
                      {catMap.get(p.categoryId) || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                      {formatBDT(p.priceBDT)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-medium tabular-nums whitespace-nowrap ${
                        p.stock === 0 ? 'text-rose-700' : p.stock <= 5 ? 'text-amber-700' : 'text-slate-700'
                      }`}
                    >
                      {formatCountBN(p.stock)} {p.unit}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span className={p.isActive !== false ? 'text-emerald-700 font-medium' : 'text-slate-400'}>
                        {p.isActive !== false ? 'দৃশ্যমান' : 'লুকানো'}
                      </span>
                      {p.featured && <span className="text-slate-400"> · জনপ্রিয়</span>}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {confirmDeleteId === p.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDelete(p.id)}
                            className="px-2.5 py-1 rounded bg-rose-600 text-white text-xs font-medium"
                          >
                            ডিলিট
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1 rounded bg-slate-100 text-slate-700 text-xs font-medium"
                          >
                            না
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            aria-label={`${p.name} এডিট`}
                            className="p-2 rounded-lg text-slate-600 hover:text-[#1D4ED8] hover:bg-blue-50 transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(p.id)}
                            aria-label={`${p.name} ডিলিট`}
                            className="p-2 rounded-lg text-slate-600 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Product Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white rounded-xl border border-slate-200 shadow-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-[#0F172A]">
                {editing ? 'পণ্য এডিট করুন' : 'নতুন পণ্য যোগ করুন'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">পণ্যের নাম *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="যেমন: AX1800 ডুয়াল-ব্যান্ড ওয়াইফাই ৬ রাউটার"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ক্যাটাগরি *</label>
                  <select
                    required
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-[#1D4ED8]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ব্র্যান্ড</label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="TP-Link, MikroTik, Hikvision..."
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B63F6]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ডিভাইস মডেল (Model)</label>
                  <input
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="যেমন: Archer AX23 / hEX S / DS-2CD1023G2"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:border-[#0B63F6]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">বিক্রয় মূল্য (BDT) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={priceBDT}
                    onChange={(e) => setPriceBDT(e.target.value)}
                    placeholder="5450"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    পূর্বের মূল্য / ছাড়ের আগে (BDT, ঐচ্ছিক)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={compareAtPriceBDT}
                    onChange={(e) => setCompareAtPriceBDT(e.target.value)}
                    placeholder="6200"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">স্টক পরিমাণ *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">একক</label>
                    <input
                      type="text"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      placeholder="পিস / রোল / সেট"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">SKU কোড</label>
                    <input
                      type="text"
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs font-mono uppercase focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ওয়ারেন্টি তথ্য</label>
                  <input
                    type="text"
                    value={warranty}
                    onChange={(e) => setWarranty(e.target.value)}
                    placeholder="১ বছর অফিসিয়াল ওয়ারেন্টি"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              {/* Image section */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <label className="block text-xs font-semibold text-slate-700">প্রধান পণ্যের ছবি</label>
                <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                  <div className="w-20 h-16 rounded-lg overflow-hidden bg-white border border-slate-200 shrink-0 flex items-center justify-center">
                    {safeImageUrl(imageUrl) ? (
                      <img
                        src={safeImageUrl(imageUrl)}
                        alt="প্রিভিউ"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Package className="w-6 h-6 text-slate-400" />
                    )}
                  </div>
                  <div className="flex-1 w-full flex gap-2">
                    <input
                      type="text"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="/images/product-router.jpg বা https://..."
                      className="flex-1 h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:border-[#1D4ED8]"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 h-10 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>আপলোড</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {IMAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setImageUrl(preset.url)}
                      className={`px-2.5 py-1 rounded-md text-xs border transition-colors ${
                        imageUrl === preset.url
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Descriptions */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">সংক্ষিপ্ত বিবরণ</label>
                <input
                  type="text"
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  placeholder="কার্ডে দেখানোর জন্য ১–২ লাইনের মূল তথ্য"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">বিস্তারিত বিবরণ</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="পণ্যের বিস্তারিত গুণাগুণ ও ব্যবহারবিধি..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              {/* Specs editor */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">টেকনিক্যাল স্পেসিফিকেশন</label>
                  <button
                    type="button"
                    onClick={() => setSpecs((prev) => [...prev, { label: '', value: '' }])}
                    className="text-xs font-medium text-[#1D4ED8] hover:underline"
                  >
                    + নতুন লাইন যোগ করুন
                  </button>
                </div>

                <div className="space-y-2">
                  {specs.map((spec, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        type="text"
                        value={spec.label}
                        onChange={(e) => handleSpecChange(idx, 'label', e.target.value)}
                        placeholder="বিষয় (যেমন: স্পিড)"
                        className="w-2/5 h-9 px-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#1D4ED8]"
                      />
                      <input
                        type="text"
                        value={spec.value}
                        onChange={(e) => handleSpecChange(idx, 'value', e.target.value)}
                        placeholder="মান (যেমন: ১৮০০ Mbps)"
                        className="flex-1 h-9 px-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#1D4ED8]"
                      />
                      <button
                        type="button"
                        onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="স্পেসিফিকেশন মুছুন"
                        className="px-2 text-slate-400 hover:text-rose-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Flags */}
              <div className="flex flex-wrap gap-6 pt-1 text-sm text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#1D4ED8]"
                  />
                  <span>জনপ্রিয় পণ্য হিসেবে উপরে দেখান</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#1D4ED8]"
                  />
                  <span>স্টোরে দৃশ্যমান রাখুন</span>
                </label>
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-lg bg-slate-100 text-slate-700 text-sm font-medium"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold disabled:opacity-60"
                >
                  {saving ? 'সংরক্ষণ হচ্ছে...' : editing ? 'আপডেট করুন' : 'পণ্য যোগ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
