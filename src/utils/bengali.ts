import { OrderStatus, PaymentMethod } from '../types';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatBDT(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  // Bangladeshi / South Asian comma grouping (e.g., 1,24,500)
  const formatted = safeAmount.toLocaleString('en-IN');
  return `৳ ${toBengaliDigits(formatted)}`;
}

export function formatCountBN(count: number): string {
  const safe = Number.isFinite(count) ? Math.round(count) : 0;
  return toBengaliDigits(safe.toLocaleString('en-IN'));
}

export function formatDateBN(isoDate: string): string {
  try {
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return isoDate;
    const months = [
      'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
      'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
    ];
    const day = toBengaliDigits(date.getDate());
    const month = months[date.getMonth()];
    const year = toBengaliDigits(date.getFullYear());
    return `${day} ${month} ${year}`;
  } catch {
    return isoDate;
  }
}

export function calcDiscountPercent(priceBDT: number, compareAtPriceBDT?: number): number {
  if (!compareAtPriceBDT || compareAtPriceBDT <= priceBDT || priceBDT <= 0) return 0;
  return Math.round(((compareAtPriceBDT - priceBDT) / compareAtPriceBDT) * 100);
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; colorClass: string; bgClass: string }
> = {
  Pending: {
    label: 'নতুন অর্ডার',
    colorClass: 'text-amber-800',
    bgClass: 'bg-amber-50 border-amber-200',
  },
  Confirmed: {
    label: 'কনফার্মড',
    colorClass: 'text-blue-800',
    bgClass: 'bg-blue-50 border-blue-200',
  },
  Packing: {
    label: 'প্যাকিং চলছে',
    colorClass: 'text-indigo-800',
    bgClass: 'bg-indigo-50 border-indigo-200',
  },
  Shipped: {
    label: 'ডেলিভারিতে আছে',
    colorClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  Delivered: {
    label: 'ডেলিভারি সম্পন্ন',
    colorClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  Cancelled: {
    label: 'বাতিল',
    colorClass: 'text-rose-800',
    bgClass: 'bg-rose-50 border-rose-200',
  },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  'Cash on Delivery': 'ক্যাশ অন ডেলিভারি',
  bKash: 'বিকাশ (bKash)',
  Nagad: 'নগদ (Nagad)',
  'Bank Transfer': 'ব্যাংক ট্রান্সফার',
};

export const BANGLADESH_DISTRICTS = [
  'ঢাকা', 'গাজীপুর', 'নারায়ণগঞ্জ', 'সাভার', 'চট্টগ্রাম', 'সিলেট', 'রাজশাহী',
  'খুলনা', 'বরিশাল', 'রংপুর', 'ময়মনসিংহ', 'কুমিল্লা', 'বগুড়া', 'যশোর',
  'কক্সবাজার', 'টাঙ্গাইল', 'নরসিংদী', 'ফেনী', 'নোয়াখালী', 'ব্রাহ্মণবাড়িয়া',
  'পাবনা', 'দিনাজপুর', 'কুষ্টিয়া', 'সাতক্ষীরা', 'ফরিদপুর', 'মাদারীপুর',
  'জামালপুর', 'কিশোরগঞ্জ', 'মৌলভীবাজার', 'হবিগঞ্জ', 'সুনামগঞ্জ', 'পটুয়াখালী',
  'ঝিনাইদহ', 'সিরাজগঞ্জ', 'নাটোর', 'নওগাঁ', 'চাঁদপুর', 'লক্ষ্মীপুর',
  'রাঙ্গামাটি', 'বান্দরবান', 'খাগড়াছড়ি', 'গোপালগঞ্জ', 'মুন্সীগঞ্জ', 'মানিকগঞ্জ',
];

export function safeImageUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) return trimmed;
  return '';
}

export function buildWhatsAppOrderUrl(phone: string, message: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function safeHexColor(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

