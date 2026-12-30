import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Upload, Package, X } from 'lucide-react';
import { Category, Product } from '../../types';
import { formatCountBN, safeImageUrl } from '../../utils/bengali';

interface CategoryManagerProps {
  categories: Category[];
  products: Product[];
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

export const CategoryManager: React.FC<CategoryManagerProps> = ({
  categories,
  products,
  token,
  onRefresh,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState(IMAGE_PRESETS[0].url);
  const [sortOrder, setSortOrder] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setSlug('');
    setDescription('');
    setImageUrl(IMAGE_PRESETS[0].url);
    setSortOrder(categories.length + 1);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description);
    setImageUrl(cat.imageUrl || IMAGE_PRESETS[0].url);
    setSortOrder(cat.sortOrder || 1);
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('ক্যাটাগরির নাম লিখুন।');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const url = editing ? `/api/categories/${editing.id}` : '/api/categories';
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: name.trim(), slug, description, imageUrl, sortOrder }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'ক্যাটাগরি সংরক্ষণ করা যায়নি।');
        return;
      }
      setModalOpen(false);
      setNotice(editing ? 'ক্যাটাগরি আপডেট হয়েছে।' : 'নতুন ক্যাটাগরি যোগ হয়েছে।');
      await onRefresh();
    } catch {
      setError('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (catId: string) => {
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/categories/${catId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'ক্যাটাগরি ডিলিট করা যায়নি।');
        setConfirmDeleteId(null);
        return;
      }
      setConfirmDeleteId(null);
      setNotice('ক্যাটাগরি ডিলিট করা হয়েছে।');
      await onRefresh();
    } catch {
      setError('সার্ভার ত্রুটি।');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">ক্যাটাগরি ব্যবস্থাপনা</h2>
          <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
            মোট {formatCountBN(categories.length)}টি ক্যাটাগরি
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>নতুন ক্যাটাগরি যোগ করুন</span>
        </button>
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {categories.map((cat) => {
          const count = products.filter((p) => p.categoryId === cat.id).length;
          const imgSrc = safeImageUrl(cat.imageUrl);
          return (
            <div
              key={cat.id}
              className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col"
            >
              <div className="aspect-[16/9] bg-[#F1F5F9] border-b border-slate-100 overflow-hidden flex items-center justify-center">
                {imgSrc ? (
                  <img
                    src={imgSrc}
                    alt={cat.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Package className="w-8 h-8 text-slate-400" />
                )}
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-[#0F172A] text-base">{cat.name}</h3>
                    <span className="text-xs text-slate-500 tabular-nums shrink-0">
                      ক্রম: {formatCountBN(cat.sortOrder)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">{cat.description}</p>
                  <p className="text-xs text-slate-500 pt-1 tabular-nums">
                    {formatCountBN(count)}টি পণ্য যুক্ত আছে
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                  {confirmDeleteId === cat.id ? (
                    <>
                      <span className="text-xs text-rose-700 mr-auto font-medium">ডিলিট করবেন?</span>
                      <button
                        type="button"
                        onClick={() => handleDelete(cat.id)}
                        className="px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium"
                      >
                        হ্যাঁ, ডিলিট
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1.5 rounded-md bg-slate-100 text-slate-700 text-xs font-medium"
                      >
                        না
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openEdit(cat)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>এডিট</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(cat.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ডিলিট</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-xl border border-slate-200 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-[#0F172A]">
                {editing ? 'ক্যাটাগরি এডিট করুন' : 'নতুন ক্যাটাগরি যোগ করুন'}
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
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ক্যাটাগরির নাম *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="যেমন: ফাইবার অপটিক সামগ্রী"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">স্লাগ (ইংরেজি, ঐচ্ছিক)</label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="fiber-optic"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">সাজানোর ক্রম</label>
                  <input
                    type="number"
                    min={1}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(Number(e.target.value) || 1)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">সংক্ষিপ্ত বিবরণ</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="ক্যাটাগরিতে কী ধরনের পণ্য থাকবে..."
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">ক্যাটাগরি ছবি</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="/images/product-router.jpg বা https://..."
                    className="flex-1 h-10 px-3 rounded-lg border border-slate-300 text-xs font-mono focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 h-10 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium cursor-pointer shrink-0">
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

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {IMAGE_PRESETS.map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      onClick={() => setImageUrl(p.url)}
                      className={`px-2.5 py-1 rounded-md text-xs border transition-colors ${
                        imageUrl === p.url
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-sm font-medium"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold disabled:opacity-60"
                >
                  {saving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
