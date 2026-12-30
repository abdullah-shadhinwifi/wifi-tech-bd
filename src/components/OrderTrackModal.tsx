import React, { useState } from 'react';
import { X, Search, PackageCheck } from 'lucide-react';
import { OrderStatus, PaymentMethod } from '../types';
import { ORDER_STATUS_META } from '../utils/bengali';
import {
  Lang,
  UI_COPY,
  formatCountByLang,
  formatDateByLang,
  formatPriceByLang,
  getOrderStatusLabel,
  getPaymentMethodLabel,
} from '../utils/i18n';

interface TrackedOrder {
  id: string;
  createdAt: string;
  status: OrderStatus;
  district: string;
  deliveryFeeBDT: number;
  subtotalBDT: number;
  totalBDT: number;
  paymentMethod: PaymentMethod;
  items: Array<{ name: string; quantity: number; unitPriceBDT: number }>;
  customerName?: string;
  address?: string;
}

interface OrderTrackModalProps {
  open: boolean;
  lang: Lang;
  onClose: () => void;
}

const PROGRESS_STEPS: OrderStatus[] = ['Pending', 'Confirmed', 'Packing', 'Shipped', 'Delivered'];

export const OrderTrackModal: React.FC<OrderTrackModalProps> = ({ open, lang, onClose }) => {
  const t = UI_COPY[lang];
  const [orderId, setOrderId] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tracked, setTracked] = useState<TrackedOrder | null>(null);

  if (!open) return null;

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderId.trim()) {
      setError(t.trackErrId);
      return;
    }

    setLoading(true);
    setError('');
    setTracked(null);

    try {
      const params = new URLSearchParams({ orderId: orderId.trim() });
      if (phone.trim()) params.set('phone', phone.trim());
      const res = await fetch(`/api/orders/track?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.order) {
        setError(data.error || t.trackErrNotFound);
        return;
      }
      setTracked(data.order);
    } catch {
      setError(t.errServer);
    } finally {
      setLoading(false);
    }
  };

  const activeStepIdx = tracked ? PROGRESS_STEPS.indexOf(tracked.status) : -1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#041A47]/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={t.trackTitle}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2">
            <PackageCheck className="w-5 h-5 text-[#0B63F6]" />
            <h2 className="text-lg font-bold text-[#041A47]">{t.trackTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleTrack} className="space-y-3">
          <div>
            <label htmlFor="track-id" className="block text-xs font-semibold text-slate-700 mb-1">
              {t.trackOrderId}
            </label>
            <input
              id="track-id"
              type="text"
              required
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="WTB-1041"
              className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm font-mono uppercase focus:outline-none focus:border-[#0B63F6]"
            />
          </div>

          <div>
            <label htmlFor="track-phone" className="block text-xs font-semibold text-slate-700 mb-1">
              {t.trackPhone}
            </label>
            <input
              id="track-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="017XXXXXXXX"
              className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:border-[#0B63F6]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0B63F6] hover:bg-[#041A47] text-white text-sm font-semibold disabled:opacity-60 transition-colors"
          >
            <Search className="w-4 h-4" />
            <span>{loading ? t.trackSearching : t.trackBtn}</span>
          </button>
        </form>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
            {error}
          </div>
        )}

        {tracked && (
          <div className="pt-4 border-t border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500">{t.orderIdLabel}</p>
                <p className="text-base font-bold text-[#041A47] font-mono">
                  {tracked.id}{' '}
                  <span className="font-sans text-xs font-normal text-slate-500">
                    · {formatDateByLang(tracked.createdAt, lang)}
                  </span>
                </p>
              </div>
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-lg border ${ORDER_STATUS_META[tracked.status].bgClass} ${ORDER_STATUS_META[tracked.status].colorClass}`}
              >
                {getOrderStatusLabel(tracked.status, lang)}
              </span>
            </div>

            {tracked.status !== 'Cancelled' && (
              <div className="grid grid-cols-5 gap-1.5 pt-1">
                {PROGRESS_STEPS.map((st, idx) => {
                  const done = idx <= activeStepIdx;
                  return (
                    <div key={st} className="space-y-1.5">
                      <div className={`h-1.5 rounded-full ${done ? 'bg-[#0B63F6]' : 'bg-slate-200'}`} />
                      <p className={`text-[11px] leading-tight ${done ? 'text-[#041A47] font-medium' : 'text-slate-400'}`}>
                        {getOrderStatusLabel(st, lang)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="text-xs text-slate-600 space-y-1 bg-slate-50 rounded-xl p-3 border border-slate-200">
              {tracked.customerName && (
                <p>
                  {t.buyerLabel} {tracked.customerName}
                </p>
              )}
              <p>
                {t.trackDistrict} {tracked.district}
              </p>
              {tracked.address && (
                <p>
                  {t.addrShortLabel} {tracked.address}
                </p>
              )}
              <p>
                {t.payShortLabel} {getPaymentMethodLabel(tracked.paymentMethod, lang)}
              </p>
            </div>

            <ul className="divide-y divide-slate-200 border-y border-slate-200 text-sm tabular-nums">
              {tracked.items.map((item, idx) => (
                <li key={idx} className="py-2 flex justify-between gap-2">
                  <span className="text-slate-700 truncate">
                    {item.name} × {formatCountByLang(item.quantity, lang)}
                  </span>
                  <span className="font-medium text-[#041A47] shrink-0">
                    {formatPriceByLang(item.unitPriceBDT * item.quantity, lang)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="flex justify-between text-base font-bold text-[#041A47] tabular-nums">
              <span>{t.grandTotal}</span>
              <span>{formatPriceByLang(tracked.totalBDT, lang)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
