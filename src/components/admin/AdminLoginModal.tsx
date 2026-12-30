import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck, ArrowLeft } from 'lucide-react';

interface AdminLoginModalProps {
  storeName?: string;
  onClose: () => void;
  onAuthenticated: (token: string, username: string) => void;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  storeName,
  onClose,
  onAuthenticated,
}) => {
  const [checking, setChecking] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [usesEnvPasscode, setUsesEnvPasscode] = useState(false);

  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/status')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setNeedsSetup(Boolean(data.needsSetup));
        setUsesEnvPasscode(Boolean(data.usesEnvPasscode));
      })
      .catch(() => {
        if (!active) return;
        setError('সার্ভারের সাথে সংযোগ করা যায়নি।');
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (needsSetup) {
      if (password.trim().length < 6) {
        setError('পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।');
        return;
      }
      if (password !== confirmPassword) {
        setError('দুটি পাসওয়ার্ড এক নয়।');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim() || 'admin', password }),
      });

      const data = await res.json();
      if (!res.ok || !data.token) {
        if (data.needsSetup) setNeedsSetup(true);
        setError(data.error || 'লগইন সফল হয়নি।');
        return;
      }

      onAuthenticated(data.token, data.user?.username || username || 'admin');
    } catch {
      setError('সার্ভার ত্রুটি। আবার চেষ্টা করুন।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full hero-tech-bg flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      <div className="hero-grid-overlay absolute inset-0 pointer-events-none" aria-hidden="true" />

      <div className="relative w-full max-w-md space-y-4">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 text-sm font-medium text-blue-100/90 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>স্টোরে ফিরে যান</span>
        </button>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#041A47] text-white flex items-center justify-center shrink-0">
              {needsSetup ? <ShieldCheck className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#041A47]">
                {needsSetup ? 'প্রথমবার অ্যাডমিন সেটআপ' : 'অ্যাডমিন প্যানেল লগইন'}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {needsSetup
                  ? 'স্টোর পরিচালনার জন্য আপনার নিজস্ব পাসওয়ার্ড সেট করুন'
                  : `${storeName || 'ওয়াইফাই টেক বিডি'} ম্যানেজমেন্ট কনসোল`}
              </p>
            </div>
          </div>

          {checking ? (
            <div className="py-8 text-center text-sm text-slate-500">যাচাই করা হচ্ছে...</div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                  {error}
                </div>
              )}

              {needsSetup && (
                <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/80 text-xs text-slate-700 leading-relaxed">
                  এটি আপনার প্রথম লগইন। এই পাসওয়ার্ডটি সার্ভারে নিরাপদে হ্যাশ করে সংরক্ষণ করা হবে।
                  ভবিষ্যতে লগইন করতে এটি মনে রাখুন।
                </div>
              )}

              {!usesEnvPasscode && (
                <div>
                  <label htmlFor="adm-user" className="block text-xs font-semibold text-slate-700 mb-1">
                    ইউজারনেম
                  </label>
                  <input
                    id="adm-user"
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm text-[#041A47] focus:outline-none focus:border-[#0B63F6]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="adm-pass" className="block text-xs font-semibold text-slate-700 mb-1">
                  {needsSetup ? 'নতুন পাসওয়ার্ড (অন্তত ৬ অক্ষর)' : 'পাসওয়ার্ড'}
                </label>
                <input
                  id="adm-pass"
                  type="password"
                  required
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm text-[#041A47] focus:outline-none focus:border-[#0B63F6]"
                />
              </div>

              {needsSetup && (
                <div>
                  <label
                    htmlFor="adm-pass-confirm"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    পাসওয়ার্ড নিশ্চিত করুন
                  </label>
                  <input
                    id="adm-pass-confirm"
                    type="password"
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm text-[#041A47] focus:outline-none focus:border-[#0B63F6]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 rounded-xl bg-[#0B63F6] hover:bg-[#041A47] text-white text-sm font-semibold disabled:opacity-60 transition-colors"
              >
                {submitting
                  ? 'অপেক্ষা করুন...'
                  : needsSetup
                  ? 'অ্যাডমিন সেটআপ সম্পন্ন করুন'
                  : 'লগইন করুন'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
