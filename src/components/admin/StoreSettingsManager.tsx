import React, { useEffect, useState } from 'react';
import { Save, Upload, Check, Lock } from 'lucide-react';
import { StoreSettings } from '../../types';
import { StoreLogo } from '../StoreLogo';

interface StoreSettingsManagerProps {
  settings: StoreSettings;
  token: string;
  onRefresh: () => Promise<void>;
}

export const StoreSettingsManager: React.FC<StoreSettingsManagerProps> = ({
  settings,
  token,
  onRefresh,
}) => {
  const [form, setForm] = useState<StoreSettings>({ ...settings });
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Admin password change
  const [usesEnvPasscode, setUsesEnvPasscode] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwNotice, setPwNotice] = useState('');
  const [pwError, setPwError] = useState('');

  useEffect(() => {
    setForm({ ...settings });
  }, [settings]);

  useEffect(() => {
    fetch('/api/admin/status', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((d) => setUsesEnvPasscode(Boolean(d.usesEnvPasscode)))
      .catch(() => {});
  }, [token]);

  const handleImageFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'logoUrl' | 'heroImageUrl' | 'heroBgImageUrl' | 'globalBgImageUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg('ছবির সাইজ ৪ MB এর কম হতে হবে।');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({
          ...prev,
          [field]: reader.result,
          ...(field === 'logoUrl' ? { logoType: 'image' } : {}),
        }));
        setErrorMsg('');
      }
    };
    reader.readAsDataURL(file);
  };

  const updateTrustItem = (
    index: number,
    key: 'title' | 'subtitle' | 'titleEn' | 'subtitleEn',
    value: string
  ) => {
    setForm((prev) => {
      const defaults = [
        { title: 'দ্রুত হোম ডেলিভারি', subtitle: '৳ ৫,০০০+ অর্ডারে ফ্রি ডেলিভারি', titleEn: 'Fast Nationwide Delivery', subtitleEn: 'Free shipping on ৳ 5,000+ orders' },
        { title: 'ক্যাশ অন ডেলিভারি', subtitle: 'পণ্য হাতে পেয়ে নিশ্চিত হয়ে পেমেন্ট করুন', titleEn: 'Cash on Delivery', subtitleEn: 'Inspect and pay safely upon arrival' },
        { title: 'অফিসিয়াল ওয়ারেন্টি', subtitle: 'প্রতিটি হার্ডওয়্যারে নির্ভরযোগ্য সাপোর্ট', titleEn: 'Official Warranty', subtitleEn: 'Dependable hardware support on every order' },
        { title: '১০০% অরিজিনাল পণ্য', subtitle: 'আইএসপি ও অফিসের জন্য যাচাইকৃত মান', titleEn: '100% Genuine Gear', subtitleEn: 'ISP-tested quality for homes & offices' },
      ];
      const next = defaults.map((def, i) => ({ ...(prev.trustItems?.[i] || def) }));
      next[index] = { ...next[index], [key]: value };
      return { ...prev, trustItems: next };
    });
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    setErrorMsg('');

    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'সেটিংস সংরক্ষণ করা যায়নি।');
        return;
      }
      setSavedMsg('সকল স্টোর সেটিংস সফলভাবে আপডেট হয়েছে।');
      await onRefresh();
    } catch {
      setErrorMsg('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwNotice('');
    if (newPassword.trim().length < 6) {
      setPwError('নতুন পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।');
      return;
    }
    setPwSaving(true);
    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword,
          newUsername: newUsername.trim() || undefined,
          newPassword: newPassword.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwError(data.error || 'পাসওয়ার্ড পরিবর্তন করা যায়নি।');
        return;
      }
      setPwNotice('অ্যাডমিন পাসওয়ার্ড সফলভাবে পরিবর্তিত হয়েছে।');
      setCurrentPassword('');
      setNewUsername('');
      setNewPassword('');
    } catch {
      setPwError('সার্ভার ত্রুটি।');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-[#0F172A]">সাইট কাস্টমাইজেশন ও সেটিংস</h2>
        <p className="text-sm text-slate-600 mt-0.5">
          স্টোরের নাম, কাস্টম লোগো, হিরো ব্যানার, ডেলিভারি চার্জ ও যোগাযোগের তথ্য পরিবর্তন করুন।
        </p>
      </div>

      {savedMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{savedMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* Branding & Logo */}
        <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <h3 className="text-base font-bold text-[#0F172A] pb-3 border-b border-slate-100">
            ব্র্যান্ডিং ও কাস্টম লোগো
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">স্টোরের নাম *</label>
              <input
                type="text"
                required
                value={form.storeName}
                onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ট্যাগলাইন</label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">স্টোর পরিচিতি</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          {/* Logo Manager */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <StoreLogo settings={form} size="md" />
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">{form.storeName || 'ওয়াইফাই টেক বিডি'}</p>
                  <p className="text-xs text-slate-500">লাইভ লোগো প্রিভিউ</p>
                </div>
              </div>

              <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200 text-xs">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, logoType: 'badge' })}
                  className={`px-3 py-1.5 rounded-md font-medium ${
                    form.logoType === 'badge' ? 'bg-[#0F172A] text-white' : 'text-slate-600'
                  }`}
                >
                  ব্যাডজ অক্ষর
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, logoType: 'image' })}
                  className={`px-3 py-1.5 rounded-md font-medium ${
                    form.logoType === 'image' ? 'bg-[#0F172A] text-white' : 'text-slate-600'
                  }`}
                >
                  কাস্টম ইমেজ লোগো
                </button>
              </div>
            </div>

            {form.logoType === 'badge' ? (
              <div className="max-w-xs">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  লোগো অক্ষর (সর্বোচ্চ ৩ অক্ষর)
                </label>
                <input
                  type="text"
                  maxLength={3}
                  value={form.logoText}
                  onChange={(e) => setForm({ ...form, logoText: e.target.value.toUpperCase() })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono uppercase focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={form.logoUrl}
                  onChange={(e) => setForm({ ...form, logoUrl: e.target.value, logoType: 'image' })}
                  placeholder="https://... অথবা ছবি আপলোড করুন"
                  className="flex-1 h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:border-[#1D4ED8]"
                />
                <label className="inline-flex items-center justify-center gap-1.5 px-4 h-10 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>লোগো আপলোড</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => handleImageFile(e, 'logoUrl')}
                    className="hidden"
                  />
                </label>
              </div>
            )}
          </div>
        </section>

        {/* Hero Banner Full Control */}
        <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <div className="pb-3 border-b border-slate-100">
            <h3 className="text-base font-bold text-[#041A47]">
              হোমপেজ ব্যানার, ব্যাকগ্রাউন্ড ও নোটিশ বার
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              হিরো ব্যানারের সম্পূর্ণ ব্যাকগ্রাউন্ড ছবি, কালার, শিরোনাম (বাংলা/ইংরেজি) ও বাটন পরিবর্তন করুন।
            </p>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.announcementEnabled}
              onChange={(e) => setForm({ ...form, announcementEnabled: e.target.checked })}
              className="w-4 h-4 rounded border-slate-300 text-[#0B63F6]"
            />
            <span>শীর্ষ নোটিশ বার প্রদর্শন করুন</span>
          </label>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">নোটিশ বারের লেখা</label>
            <input
              type="text"
              value={form.announcementText}
              onChange={(e) => setForm({ ...form, announcementText: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B63F6]"
            />
          </div>

          {/* Live Hero Preview */}
          <div
            className="relative rounded-xl overflow-hidden p-5 text-white border border-slate-200"
            style={{
              background: `linear-gradient(128deg, ${form.heroBgColor || '#041A47'} 0%, ${form.heroBgColorEnd || '#093E9E'} 100%)`,
              color: form.heroTextColor || '#FFFFFF',
            }}
          >
            {form.heroBgImageUrl && (
              <img
                src={form.heroBgImageUrl}
                alt=""
                className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
              />
            )}
            <div className="relative space-y-1">
              <p className="text-[11px] uppercase tracking-wider opacity-80">লাইভ ব্যানার প্রিভিউ</p>
              <p className="text-lg font-bold leading-snug">{form.heroTitle || 'শিরোনাম'}</p>
              <p className="text-xs opacity-85 line-clamp-1">{form.heroSubtitle}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">হিরো শিরোনাম (বাংলা)</label>
              <input
                type="text"
                value={form.heroTitle}
                onChange={(e) => setForm({ ...form, heroTitle: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B63F6]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Hero Title (English)</label>
              <input
                type="text"
                value={form.heroTitleEn || ''}
                onChange={(e) => setForm({ ...form, heroTitleEn: e.target.value })}
                placeholder="Smart Networking & Security Gear"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B63F6]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">হিরো উপ-শিরোনাম (বাংলা)</label>
              <textarea
                rows={2}
                value={form.heroSubtitle}
                onChange={(e) => setForm({ ...form, heroSubtitle: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B63F6]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Hero Subtitle (English)</label>
              <textarea
                rows={2}
                value={form.heroSubtitleEn || ''}
                onChange={(e) => setForm({ ...form, heroSubtitleEn: e.target.value })}
                placeholder="Routers, switches, cables, RAM, storage & cameras."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B63F6]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">প্রধান বাটন (BN)</label>
              <input
                type="text"
                value={form.heroPrimaryCta}
                onChange={(e) => setForm({ ...form, heroPrimaryCta: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0B63F6]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Primary CTA (EN)</label>
              <input
                type="text"
                value={form.heroPrimaryCtaEn || ''}
                onChange={(e) => setForm({ ...form, heroPrimaryCtaEn: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0B63F6]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">দ্বিতীয় বাটন (BN)</label>
              <input
                type="text"
                value={form.heroSecondaryCta || ''}
                onChange={(e) => setForm({ ...form, heroSecondaryCta: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0B63F6]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Secondary CTA (EN)</label>
              <input
                type="text"
                value={form.heroSecondaryCtaEn || ''}
                onChange={(e) => setForm({ ...form, heroSecondaryCtaEn: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0B63F6]"
              />
            </div>
          </div>

          {/* Hero Full Background Image & Colors */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">হিরো ব্যাকগ্রাউন্ড শুরু</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={form.heroBgColor || '#041A47'}
                    onChange={(e) => setForm({ ...form, heroBgColor: e.target.value })}
                    className="w-10 h-10 rounded border border-slate-300 cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={form.heroBgColor || '#041A47'}
                    onChange={(e) => setForm({ ...form, heroBgColor: e.target.value })}
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">হিরো ব্যাকগ্রাউন্ড শেষ</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={form.heroBgColorEnd || '#093E9E'}
                    onChange={(e) => setForm({ ...form, heroBgColorEnd: e.target.value })}
                    className="w-10 h-10 rounded border border-slate-300 cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={form.heroBgColorEnd || '#093E9E'}
                    onChange={(e) => setForm({ ...form, heroBgColorEnd: e.target.value })}
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">হিরো লেখার কালার</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={form.heroTextColor || '#FFFFFF'}
                    onChange={(e) => setForm({ ...form, heroTextColor: e.target.value })}
                    className="w-10 h-10 rounded border border-slate-300 cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    value={form.heroTextColor || '#FFFFFF'}
                    onChange={(e) => setForm({ ...form, heroTextColor: e.target.value })}
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                হিরো সম্পূর্ণ ব্যাকগ্রাউন্ড ছবি (ঐচ্ছিক)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={form.heroBgImageUrl || ''}
                  onChange={(e) => setForm({ ...form, heroBgImageUrl: e.target.value })}
                  placeholder="https://... অথবা ছবি আপলোড করুন (খালি রাখলে শুধু গ্রেডিয়েন্ট)"
                  className="flex-1 h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:border-[#0B63F6]"
                />
                <label className="inline-flex items-center justify-center gap-1.5 px-3 h-10 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>আপলোড</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => handleImageFile(e, 'heroBgImageUrl')}
                    className="hidden"
                  />
                </label>
                {form.heroBgImageUrl && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, heroBgImageUrl: '' })}
                    className="px-3 h-10 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium shrink-0"
                  >
                    মুছুন
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-200">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.heroShowSideImage !== false}
                  onChange={(e) => setForm({ ...form, heroShowSideImage: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-[#0B63F6]"
                />
                <span>ব্যানারের ডানপাশে পণ্যের ছবি দেখান</span>
              </label>

              {form.heroShowSideImage !== false && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={form.heroImageUrl}
                    onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })}
                    className="flex-1 h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:border-[#0B63F6]"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 h-10 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>ছবি</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => handleImageFile(e, 'heroImageUrl')}
                      className="hidden"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Global Page Background & Theme Colors */}
        <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-[#041A47]">
                গ্লোবাল ব্যাকগ্রাউন্ড ও থিম কালার
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                পুরো ওয়েবসাইটের ব্যাকগ্রাউন্ড ছবি, পেজের রঙ এবং প্রাইমারি/সেকেন্ডারি থিম কালার পরিবর্তন করুন।
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  globalBgColor: '#F3F6FB',
                  globalBgImageUrl: '',
                  primaryColor: '#0B63F6',
                  secondaryColor: '#041A47',
                  heroBgColor: '#041A47',
                  heroBgColorEnd: '#093E9E',
                  heroTextColor: '#FFFFFF',
                })
              }
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium"
            >
              ডিফল্ট থিমে রিসেট
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">পেজের ব্যাকগ্রাউন্ড কালার</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={form.globalBgColor || '#F3F6FB'}
                  onChange={(e) => setForm({ ...form, globalBgColor: e.target.value })}
                  className="w-10 h-10 rounded border border-slate-300 cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={form.globalBgColor || '#F3F6FB'}
                  onChange={(e) => setForm({ ...form, globalBgColor: e.target.value })}
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">প্রাইমারি বাটন কালার</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={form.primaryColor || '#0B63F6'}
                  onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                  className="w-10 h-10 rounded border border-slate-300 cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={form.primaryColor || '#0B63F6'}
                  onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">নোটিশ ও ফুটার কালার</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={form.secondaryColor || '#041A47'}
                  onChange={(e) => setForm({ ...form, secondaryColor: e.target.value })}
                  className="w-10 h-10 rounded border border-slate-300 cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={form.secondaryColor || '#041A47'}
                  onChange={(e) => setForm({ ...form, secondaryColor: e.target.value })}
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              গ্লোবাল পেজ ব্যাকগ্রাউন্ড ছবি (ঐচ্ছিক)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={form.globalBgImageUrl || ''}
                onChange={(e) => setForm({ ...form, globalBgImageUrl: e.target.value })}
                placeholder="https://... অথবা ব্যাকগ্রাউন্ড ছবি আপলোড করুন"
                className="flex-1 h-10 px-3 rounded-lg border border-slate-300 text-xs font-mono focus:outline-none focus:border-[#0B63F6]"
              />
              <label className="inline-flex items-center justify-center gap-1.5 px-3 h-10 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" />
                <span>আপলোড</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => handleImageFile(e, 'globalBgImageUrl')}
                  className="hidden"
                />
              </label>
              {form.globalBgImageUrl && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, globalBgImageUrl: '' })}
                  className="px-3 h-10 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium shrink-0"
                >
                  মুছুন
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Editable Trust Strip (4 lower feature items under Hero) */}
        <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <h3 className="text-base font-bold text-[#041A47] pb-3 border-b border-slate-100">
            হিরোর নিচের ৪টি ফিচার / আস্থা বার্তা
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[0, 1, 2, 3].map((idx) => {
              const item = form.trustItems?.[idx] || {
                title: '',
                subtitle: '',
                titleEn: '',
                subtitleEn: '',
              };
              return (
                <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <p className="text-xs font-bold text-[#041A47]">ফিচার #{idx + 1}</p>
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) => updateTrustItem(idx, 'title', e.target.value)}
                    placeholder="শিরোনাম (বাংলা)"
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={item.subtitle}
                    onChange={(e) => updateTrustItem(idx, 'subtitle', e.target.value)}
                    placeholder="সংক্ষিপ্ত বিবরণ (বাংলা)"
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={item.titleEn || ''}
                    onChange={(e) => updateTrustItem(idx, 'titleEn', e.target.value)}
                    placeholder="Title (English)"
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={item.subtitleEn || ''}
                    onChange={(e) => updateTrustItem(idx, 'subtitleEn', e.target.value)}
                    placeholder="Subtitle (English)"
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>
              );
            })}
          </div>
        </section>

        {/* Delivery & Payment */}
        <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <h3 className="text-base font-bold text-[#0F172A] pb-3 border-b border-slate-100">
            ডেলিভারি চার্জ ও পেমেন্ট তথ্য (BDT)
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ঢাকার ভিতরে চার্জ (৳)</label>
              <input
                type="number"
                min={0}
                value={form.deliveryFeeInsideDhakaBDT}
                onChange={(e) => setForm({ ...form, deliveryFeeInsideDhakaBDT: Number(e.target.value) || 0 })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ঢাকার বাইরে চার্জ (৳)</label>
              <input
                type="number"
                min={0}
                value={form.deliveryFeeOutsideDhakaBDT}
                onChange={(e) => setForm({ ...form, deliveryFeeOutsideDhakaBDT: Number(e.target.value) || 0 })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ফ্রি ডেলিভারি সীমা (৳)</label>
              <input
                type="number"
                min={0}
                value={form.freeDeliveryThresholdBDT}
                onChange={(e) => setForm({ ...form, freeDeliveryThresholdBDT: Number(e.target.value) || 0 })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">বিকাশ নম্বর</label>
              <input
                type="text"
                value={form.bkashNumber}
                onChange={(e) => setForm({ ...form, bkashNumber: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">নগদ নম্বর</label>
              <input
                type="text"
                value={form.nagadNumber}
                onChange={(e) => setForm({ ...form, nagadNumber: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">ব্যাংক অ্যাকাউন্ট তথ্য</label>
            <input
              type="text"
              value={form.bankDetails}
              onChange={(e) => setForm({ ...form, bankDetails: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
        </section>

        {/* Contact & Showroom */}
        <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <h3 className="text-base font-bold text-[#0F172A] pb-3 border-b border-slate-100">
            যোগাযোগ ও শোরুম ঠিকানা
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ফোন নম্বর</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">হোয়াটসঅ্যাপ নম্বর (কান্ট্রি কোডসহ)</label>
              <input
                type="text"
                value={form.whatsappNumber}
                onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                placeholder="+8801700000000"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ইমেইল</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">খোলার সময়</label>
              <input
                type="text"
                value={form.businessHours}
                onChange={(e) => setForm({ ...form, businessHours: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">শোরুম ঠিকানা</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ফেসবুক পেজ লিংক (Facebook URL)</label>
              <input
                type="url"
                value={form.facebookUrl || ''}
                onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
                placeholder="https://www.facebook.com/yourpage"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs font-mono focus:outline-none focus:border-[#0B63F6]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ইউটিউব চ্যানেল লিংক (YouTube URL)</label>
              <input
                type="url"
                value={form.youtubeUrl || ''}
                onChange={(e) => setForm({ ...form, youtubeUrl: e.target.value })}
                placeholder="https://www.youtube.com/@yourchannel"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs font-mono focus:outline-none focus:border-[#0B63F6]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">ফুটার কপিরাইট লেখা</label>
            <input
              type="text"
              value={form.footerCopyright}
              onChange={(e) => setForm({ ...form, footerCopyright: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B63F6]"
            />
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'সংরক্ষণ হচ্ছে...' : 'সকল সেটিংস সংরক্ষণ করুন'}</span>
          </button>
        </div>
      </form>

      {/* Admin Security */}
      <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <Lock className="w-4 h-4 text-[#0F172A]" />
          <h3 className="text-base font-bold text-[#0F172A]">অ্যাডমিন পাসওয়ার্ড পরিবর্তন</h3>
        </div>

        {usesEnvPasscode ? (
          <p className="text-xs text-slate-600">
            বর্তমানে পাসওয়ার্ড সার্ভারের <code className="font-mono">ADMIN_PASSCODE</code> সিক্রেট থেকে নিয়ন্ত্রিত হচ্ছে।
          </p>
        ) : (
          <form onSubmit={handlePasswordChange} className="space-y-4">
            {pwNotice && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                {pwNotice}
              </div>
            )}
            {pwError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                {pwError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">বর্তমান পাসওয়ার্ড *</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">নতুন ইউজারনেম (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="admin"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">নতুন পাসওয়ার্ড *</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="অন্তত ৬ অক্ষর"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={pwSaving}
                className="px-5 py-2.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-sm font-medium disabled:opacity-60"
              >
                {pwSaving ? 'আপডেট হচ্ছে...' : 'পাসওয়ার্ড আপডেট করুন'}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
};
