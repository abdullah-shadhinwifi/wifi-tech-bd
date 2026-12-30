import React, { useState } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  CheckCircle2,
  Copy,
  Check,
  ArrowLeft,
  MessageCircle,
  Package,
} from 'lucide-react';
import { CartItem, Order, PaymentMethod, StoreSettings } from '../types';
import { BANGLADESH_DISTRICTS, buildWhatsAppOrderUrl, safeImageUrl } from '../utils/bengali';
import {
  Lang,
  UI_COPY,
  formatCountByLang,
  formatPriceByLang,
  getPaymentMethodLabel,
} from '../utils/i18n';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  settings: StoreSettings;
  lang: Lang;
  onClose: () => void;
  onUpdateQty: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onOrderCreated: (order: Order) => void;
  onWhatsAppClick: (details: string) => void;
}

type DrawerStep = 'cart' | 'checkout' | 'confirmed';

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  settings,
  lang,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onOrderCreated,
  onWhatsAppClick,
}) => {
  const t = UI_COPY[lang];
  const [step, setStep] = useState<DrawerStep>('cart');
  const [deliveryZone, setDeliveryZone] = useState<'inside_dhaka' | 'outside_dhaka'>('inside_dhaka');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [district, setDistrict] = useState('ঢাকা');
  const [address, setAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash on Delivery');
  const [paymentSenderRef, setPaymentSenderRef] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  if (!open) return null;

  const subtotalBDT = items.reduce((sum, item) => sum + item.product.priceBDT * item.quantity, 0);
  const freeThreshold = Number(settings.freeDeliveryThresholdBDT) || 0;
  const qualifiesFree = freeThreshold > 0 && subtotalBDT >= freeThreshold;
  const deliveryFeeBDT =
    items.length === 0 || qualifiesFree
      ? 0
      : deliveryZone === 'inside_dhaka'
      ? Number(settings.deliveryFeeInsideDhakaBDT) || 70
      : Number(settings.deliveryFeeOutsideDhakaBDT) || 130;
  const totalBDT = subtotalBDT + deliveryFeeBDT;

  const handleClose = () => {
    setError('');
    if (step === 'confirmed') {
      setStep('cart');
      setConfirmedOrder(null);
    }
    onClose();
  };

  const handleDistrictChange = (nextDistrict: string) => {
    setDistrict(nextDistrict);
    setDeliveryZone(nextDistrict === 'ঢাকা' ? 'inside_dhaka' : 'outside_dhaka');
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!customerName.trim()) {
      setError(t.errName);
      return;
    }
    if (customerPhone.replace(/[^\d]/g, '').length < 10) {
      setError(t.errPhone);
      return;
    }
    if (!address.trim() || address.trim().length < 5) {
      setError(t.errAddress);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerEmail: customerEmail.trim(),
          district,
          address: address.trim(),
          deliveryZone,
          paymentMethod,
          paymentSenderRef: paymentSenderRef.trim(),
          notes: notes.trim(),
          items: items.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.order) {
        setError(data.error || t.errOrderFail);
        return;
      }

      setConfirmedOrder(data.order);
      setStep('confirmed');
      onOrderCreated(data.order);
      setCustomerName('');
      setCustomerPhone('');
      setCustomerEmail('');
      setAddress('');
      setPaymentSenderRef('');
      setNotes('');
    } catch {
      setError(t.errServer);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyOrderId = () => {
    if (!confirmedOrder) return;
    navigator.clipboard?.writeText(confirmedOrder.id).catch(() => {});
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 1800);
  };

  const handleWhatsAppConfirm = () => {
    if (!confirmedOrder) return;
    const itemLines = confirmedOrder.items
      .map(
        (i) =>
          `• ${i.name} × ${formatCountByLang(i.quantity, lang)} (${formatPriceByLang(i.unitPriceBDT * i.quantity, lang)})`
      )
      .join('\n');
    const msg =
      lang === 'en'
        ? `New Order Confirmation (${t.brandName})\nOrder ID: ${confirmedOrder.id}\nName: ${confirmedOrder.customerName}\nPhone: ${confirmedOrder.customerPhone}\nAddress: ${confirmedOrder.address}, ${confirmedOrder.district}\n\nItems:\n${itemLines}\n\nTotal: ${formatPriceByLang(confirmedOrder.totalBDT, 'en')}`
        : `নতুন অর্ডার কনফার্মেশন (${settings.storeName})\nঅর্ডার আইডি: ${confirmedOrder.id}\nনাম: ${confirmedOrder.customerName}\nমোবাইল: ${confirmedOrder.customerPhone}\nঠিকানা: ${confirmedOrder.address}, ${confirmedOrder.district}\n\nপণ্য:\n${itemLines}\n\nমোট মূল্য: ${formatPriceByLang(confirmedOrder.totalBDT, 'bn')}`;
    const url = buildWhatsAppOrderUrl(settings.whatsappNumber, msg);
    if (url) {
      onWhatsAppClick(`Order ${confirmedOrder.id}`);
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const totalItems = items.reduce((s, i) => s + i.quantity, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#041A47]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={t.cartTitle}
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-white border-l border-slate-200 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep('cart');
                }}
                aria-label="Back to cart"
                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="text-lg font-bold text-[#041A47]">
              {step === 'cart' && `${t.cartTitle} (${formatCountByLang(totalItems, lang)})`}
              {step === 'checkout' && t.checkoutTitle}
              {step === 'confirmed' && t.confirmedTitle}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label={t.close}
            className="p-2 rounded-lg text-slate-500 hover:text-[#041A47] hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 'cart' && (
            <>
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
                  <ShoppingBag className="w-12 h-12 text-slate-300" />
                  <h3 className="text-base font-semibold text-[#041A47]">{t.emptyCartTitle}</h3>
                  <p className="text-sm text-slate-500 max-w-xs">{t.emptyCartSub}</p>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="mt-2 px-5 py-2.5 rounded-xl bg-[#0B63F6] hover:bg-[#041A47] text-white text-sm font-semibold"
                  >
                    {t.browseProducts}
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {freeThreshold > 0 && (
                    <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/80 text-xs text-[#041A47] tabular-nums">
                      {qualifiesFree
                        ? t.freeQualified
                        : `${t.freeRemainingPrefix} ${formatPriceByLang(freeThreshold - subtotalBDT, lang)} ${t.freeRemainingSuffix}`}
                    </div>
                  )}

                  <ul className="divide-y divide-slate-200">
                    {items.map(({ product, quantity }) => {
                      const thumb = safeImageUrl(product.images?.[0]);
                      return (
                        <li key={product.id} className="py-4 flex gap-3.5">
                          <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#EEF2F8] border border-slate-200 shrink-0 flex items-center justify-center">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={product.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Package className="w-6 h-6 text-slate-400" />
                            )}
                          </div>

                          <div className="flex-1 min-w-0 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="text-sm font-semibold text-[#041A47] leading-snug line-clamp-2">
                                {product.name}
                              </h4>
                              <button
                                type="button"
                                onClick={() => onRemoveItem(product.id)}
                                aria-label={`Remove ${product.name}`}
                                className="p-1 text-slate-400 hover:text-[#E11D2E] shrink-0"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50">
                                <button
                                  type="button"
                                  onClick={() => onUpdateQty(product.id, quantity - 1)}
                                  aria-label="Decrease"
                                  className="w-7 h-7 flex items-center justify-center text-slate-700 hover:bg-slate-200 rounded-l-lg"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="w-8 text-center text-xs font-semibold tabular-nums">
                                  {formatCountByLang(quantity, lang)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateQty(product.id, Math.min(product.stock, quantity + 1))
                                  }
                                  aria-label="Increase"
                                  className="w-7 h-7 flex items-center justify-center text-slate-700 hover:bg-slate-200 rounded-r-lg"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <span className="text-sm font-bold text-[#041A47] tabular-nums">
                                {formatPriceByLang(product.priceBDT * quantity, lang)}
                              </span>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  {/* Delivery zone selector */}
                  <div className="pt-2 space-y-2">
                    <p className="text-xs font-semibold text-slate-700">{t.deliveryZoneLabel}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDeliveryZone('inside_dhaka');
                          setDistrict('ঢাকা');
                        }}
                        className={`p-2.5 rounded-xl border text-xs font-medium text-left transition-colors tabular-nums ${
                          deliveryZone === 'inside_dhaka'
                            ? 'border-[#0B63F6] bg-blue-50 text-[#0B63F6]'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="block font-semibold">{t.insideDhaka}</span>
                        <span className="block text-[11px] opacity-80">
                          {qualifiesFree
                            ? t.freeText
                            : formatPriceByLang(settings.deliveryFeeInsideDhakaBDT, lang)}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDeliveryZone('outside_dhaka');
                          if (district === 'ঢাকা') setDistrict('চট্টগ্রাম');
                        }}
                        className={`p-2.5 rounded-xl border text-xs font-medium text-left transition-colors tabular-nums ${
                          deliveryZone === 'outside_dhaka'
                            ? 'border-[#0B63F6] bg-blue-50 text-[#0B63F6]'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="block font-semibold">{t.outsideDhaka}</span>
                        <span className="block text-[11px] opacity-80">
                          {qualifiesFree
                            ? t.freeText
                            : formatPriceByLang(settings.deliveryFeeOutsideDhakaBDT, lang)}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="checkout-form" onSubmit={handleSubmitOrder} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="chk-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.fullName}
                </label>
                <input
                  id="chk-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={t.fullNamePlaceholder}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm text-[#041A47] focus:outline-none focus:border-[#0B63F6]"
                />
              </div>

              <div>
                <label htmlFor="chk-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.phoneLabel}
                </label>
                <input
                  id="chk-phone"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm text-[#041A47] font-mono focus:outline-none focus:border-[#0B63F6]"
                />
              </div>

              <div>
                <label htmlFor="chk-district" className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.districtLabel}
                </label>
                <select
                  id="chk-district"
                  value={district}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm text-[#041A47] bg-white focus:outline-none focus:border-[#0B63F6]"
                >
                  {BANGLADESH_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="chk-address" className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.addressLabel}
                </label>
                <textarea
                  id="chk-address"
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t.addressPlaceholder}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-[#041A47] focus:outline-none focus:border-[#0B63F6]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.paymentMethodLabel}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Cash on Delivery', 'bKash', 'Nagad', 'Bank Transfer'] as PaymentMethod[]).map(
                    (method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-medium text-left transition-colors ${
                          paymentMethod === method
                            ? 'border-[#0B63F6] bg-blue-50 text-[#0B63F6]'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {getPaymentMethodLabel(method, lang)}
                      </button>
                    )
                  )}
                </div>
              </div>

              {paymentMethod === 'bKash' && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <p className="text-slate-700">
                    {t.bkashNoLabel} <strong className="font-mono">{settings.bkashNumber}</strong>
                  </p>
                  <input
                    type="text"
                    value={paymentSenderRef}
                    onChange={(e) => setPaymentSenderRef(e.target.value)}
                    placeholder={t.trxPlaceholder}
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:border-[#0B63F6]"
                  />
                </div>
              )}

              {paymentMethod === 'Nagad' && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <p className="text-slate-700">
                    {t.nagadNoLabel} <strong className="font-mono">{settings.nagadNumber}</strong>
                  </p>
                  <input
                    type="text"
                    value={paymentSenderRef}
                    onChange={(e) => setPaymentSenderRef(e.target.value)}
                    placeholder={t.trxPlaceholder}
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:border-[#0B63F6]"
                  />
                </div>
              )}

              {paymentMethod === 'Bank Transfer' && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <p className="text-slate-700">{settings.bankDetails}</p>
                  <input
                    type="text"
                    value={paymentSenderRef}
                    onChange={(e) => setPaymentSenderRef(e.target.value)}
                    placeholder={t.refPlaceholder}
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:border-[#0B63F6]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="chk-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.notesLabel}
                </label>
                <input
                  id="chk-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t.notesPlaceholder}
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm text-[#041A47] focus:outline-none focus:border-[#0B63F6]"
                />
              </div>

              <div>
                <label htmlFor="chk-email" className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.emailLabel}
                </label>
                <input
                  id="chk-email"
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm text-[#041A47] focus:outline-none focus:border-[#0B63F6]"
                />
              </div>
            </form>
          )}

          {step === 'confirmed' && confirmedOrder && (
            <div className="space-y-5 py-2">
              <div className="text-center space-y-2 pb-4 border-b border-slate-200">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                <h3 className="text-xl font-bold text-[#041A47]">{t.thankYouTitle}</h3>
                <p className="text-sm text-slate-600">{t.thankYouSub}</p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-500">{t.orderIdLabel}</p>
                    <p className="text-lg font-bold font-mono text-[#041A47]">{confirmedOrder.id}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyOrderId}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    {copiedId ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedId ? t.copiedLabel : t.copyLabel}</span>
                  </button>
                </div>

                <div className="pt-2 border-t border-slate-200 text-xs text-slate-600 space-y-1">
                  <p>
                    <span className="text-slate-500">{t.buyerLabel}</span> {confirmedOrder.customerName}
                  </p>
                  <p>
                    <span className="text-slate-500">{t.mobileLabel}</span>{' '}
                    <span className="font-mono">{confirmedOrder.customerPhone}</span>
                  </p>
                  <p>
                    <span className="text-slate-500">{t.addrShortLabel}</span>{' '}
                    {confirmedOrder.address}, {confirmedOrder.district}
                  </p>
                  <p>
                    <span className="text-slate-500">{t.payShortLabel}</span>{' '}
                    {getPaymentMethodLabel(confirmedOrder.paymentMethod, lang)}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700">{t.orderedItemsTitle}</p>
                <ul className="divide-y divide-slate-200 border-y border-slate-200">
                  {confirmedOrder.items.map((item, idx) => (
                    <li
                      key={idx}
                      className="py-2.5 flex items-center justify-between gap-2 text-sm tabular-nums"
                    >
                      <span className="text-slate-800 truncate">
                        {item.name} × {formatCountByLang(item.quantity, lang)}
                      </span>
                      <span className="font-medium text-[#041A47] shrink-0">
                        {formatPriceByLang(item.unitPriceBDT * item.quantity, lang)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="flex items-center justify-between text-base font-bold text-[#041A47] pt-1 tabular-nums">
                  <span>{t.grandTotal}</span>
                  <span>{formatPriceByLang(confirmedOrder.totalBDT, lang)}</span>
                </div>
              </div>

              {settings.whatsappNumber && (
                <button
                  type="button"
                  onClick={handleWhatsAppConfirm}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{t.sendReceiptWA}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Footer Summary */}
        {step !== 'confirmed' && items.length > 0 && (
          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 space-y-3 shrink-0">
            <div className="space-y-1.5 text-sm tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>{t.subtotal}</span>
                <span>{formatPriceByLang(subtotalBDT, lang)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{t.deliveryCharge}</span>
                <span>
                  {deliveryFeeBDT === 0 ? t.freeText : formatPriceByLang(deliveryFeeBDT, lang)}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#041A47] pt-1.5 border-t border-slate-200">
                <span>{t.grandTotal}</span>
                <span>{formatPriceByLang(totalBDT, lang)}</span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full py-3 px-4 rounded-xl bg-[#0B63F6] hover:bg-[#041A47] text-white text-sm font-semibold transition-colors"
              >
                {t.proceedCheckout}
              </button>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting}
                className="w-full py-3 px-4 rounded-xl bg-[#0B63F6] hover:bg-[#041A47] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
              >
                {submitting
                  ? t.submittingOrder
                  : `${t.confirmOrder} (${formatPriceByLang(totalBDT, lang)})`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
