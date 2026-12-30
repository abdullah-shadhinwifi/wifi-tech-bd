import { Category, OrderStatus, PaymentMethod } from '../types';
import { formatBDT, formatCountBN, formatDateBN, toBengaliDigits } from './bengali';

export type Lang = 'bn' | 'en';

export const LANG_STORAGE_KEY = 'wifitechbd_lang';

export function readStoredLang(): Lang {
  try {
    const val = window.localStorage.getItem(LANG_STORAGE_KEY);
    return val === 'en' ? 'en' : 'bn';
  } catch {
    return 'bn';
  }
}

export function formatPriceByLang(amount: number, lang: Lang): string {
  if (lang === 'en') {
    const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
    return `৳ ${safe.toLocaleString('en-IN')}`;
  }
  return formatBDT(amount);
}

export function formatCountByLang(count: number, lang: Lang): string {
  if (lang === 'en') {
    const safe = Number.isFinite(count) ? Math.round(count) : 0;
    return safe.toLocaleString('en-IN');
  }
  return formatCountBN(count);
}

export function formatPercentByLang(pct: number, lang: Lang): string {
  return lang === 'en' ? `${pct}%` : `${toBengaliDigits(pct)}%`;
}

export function formatDateByLang(isoDate: string, lang: Lang): string {
  if (lang === 'en') {
    try {
      const date = new Date(isoDate);
      if (Number.isNaN(date.getTime())) return isoDate;
      return date.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return isoDate;
    }
  }
  return formatDateBN(isoDate);
}

const CATEGORY_EN_MAP: Record<string, { name: string; description: string }> = {
  routers: {
    name: 'Routers & Access Points',
    description: 'Dual-band Wi-Fi 6 routers, MikroTik gateways & mesh systems',
  },
  switches: {
    name: 'Wi-Fi & Network Switches',
    description: 'Managed & unmanaged Gigabit and PoE switches for ISP & office',
  },
  cables: {
    name: 'Ethernet Cables & Patch Cords',
    description: 'Cat6 / Cat6A cable rolls and ready-made RJ45 patch cords',
  },
  'ram-storage': {
    name: 'RAM, HDD & NVMe SSD',
    description: 'DDR4/DDR5 memory, NVMe SSDs and surveillance/server HDDs',
  },
  tools: {
    name: 'Wi-Fi Tools & Instruments',
    description: 'Crimpers, cable testers, PoE injectors & ISP setup gear',
  },
  'wifi-tools': {
    name: 'Wi-Fi Tools & Instruments',
    description: 'Crimpers, cable testers, PoE injectors & ISP setup gear',
  },
  'cameras-security': {
    name: 'IP/CCTV Cameras & NVR/DVR',
    description: 'IP cameras, CCTV cameras, PoE NVRs & HD DVR recorders',
  },
};

export function getCategoryLabel(cat: Category, lang: Lang): string {
  if (lang === 'en') {
    const mapped = CATEGORY_EN_MAP[cat.slug];
    if (mapped) return mapped.name;
  }
  return cat.name;
}

export function getCategoryDesc(cat: Category, lang: Lang): string {
  if (lang === 'en') {
    const mapped = CATEGORY_EN_MAP[cat.slug];
    if (mapped) return mapped.description;
  }
  return cat.description;
}

export function getOrderStatusLabel(status: OrderStatus, lang: Lang): string {
  const en: Record<OrderStatus, string> = {
    Pending: 'Pending',
    Confirmed: 'Confirmed',
    Packing: 'Packing',
    Shipped: 'Shipped',
    Delivered: 'Delivered',
    Cancelled: 'Cancelled',
  };
  const bn: Record<OrderStatus, string> = {
    Pending: 'নতুন অর্ডার',
    Confirmed: 'কনফার্মড',
    Packing: 'প্যাকিং চলছে',
    Shipped: 'ডেলিভারিতে আছে',
    Delivered: 'ডেলিভারি সম্পন্ন',
    Cancelled: 'বাতিল',
  };
  return lang === 'en' ? en[status] : bn[status];
}

export function getPaymentMethodLabel(method: PaymentMethod, lang: Lang): string {
  const en: Record<PaymentMethod, string> = {
    'Cash on Delivery': 'Cash on Delivery',
    bKash: 'bKash',
    Nagad: 'Nagad',
    'Bank Transfer': 'Bank Transfer',
  };
  const bn: Record<PaymentMethod, string> = {
    'Cash on Delivery': 'ক্যাশ অন ডেলিভারি',
    bKash: 'বিকাশ (bKash)',
    Nagad: 'নগদ (Nagad)',
    'Bank Transfer': 'ব্যাংক ট্রান্সফার',
  };
  return lang === 'en' ? en[method] : bn[method];
}

export const UI_COPY = {
  bn: {
    brandName: 'ওয়াইফাই টেক বিডি',
    navProducts: 'পণ্যসমূহ',
    navCategories: 'ক্যাটাগরি',
    navTrack: 'অর্ডার ট্র্যাক',
    navContact: 'যোগাযোগ',
    navCart: 'কার্ট',
    whatsappTitle: 'হোয়াটসঅ্যাপে সরাসরি যোগাযোগ',
    dismissNotice: 'নোটিশ বন্ধ করুন',

    heroEyebrow: 'Stay Connected · Stay Ahead',
    heroTitleDefault: 'স্মার্ট নেটওয়ার্কিং ও সিকিউরিটি হার্ডওয়্যার',
    heroSubtitleDefault: 'রাউটার, সুইচ, কেবল, র‍্যাম, স্টোরেজ এবং IP/CCTV ক্যামেরা — এক বিশ্বস্ত স্টোরে।',
    heroCtaPrimary: 'সকল পণ্য দেখুন',
    heroCtaSecondary: 'অর্ডার ট্র্যাক',
    heroStat1: '১০০% অরিজিনাল স্টক',
    heroStat2: '৬৪ জেলায় ডেলিভারি',
    heroStat3: 'এক্সপার্ট টেক সাপোর্ট',
    heroBannerAlt: 'Wi-Fi Tech BD — নেটওয়ার্কিং ও কম্পিউটার হার্ডওয়্যার ব্র্যান্ড ব্যানার',

    trust1Title: 'দ্রুত হোম ডেলিভারি',
    trust1FreeSuffix: 'অর্ডারে ফ্রি ডেলিভারি',
    trust1Inside: 'ঢাকায়',
    trust1Outside: 'বাইরে',
    trust2Title: 'ক্যাশ অন ডেলিভারি',
    trust2Sub: 'পণ্য হাতে পেয়ে নিশ্চিত হয়ে পেমেন্ট করুন',
    trust3Title: 'অফিসিয়াল ওয়ারেন্টি',
    trust3Sub: 'প্রতিটি হার্ডওয়্যারে নির্ভরযোগ্য সাপোর্ট',
    trust4Title: '১০০% অরিজিনাল পণ্য',
    trust4Sub: 'আইএসপি ও অফিসের জন্য যাচাইকৃত মান',

    categoriesTitle: 'প্রধান ক্যাটাগরি',
    categoriesSub: 'আপনার বাসা, অফিস বা আইএসপি সেটআপের জন্য সঠিক হার্ডওয়্যার বেছে নিন',
    viewAllCategories: 'সব ক্যাটাগরি দেখুন',
    itemsSuffix: 'টি পণ্য',

    catalogTitleAll: 'সকল নেটওয়ার্কিং ও টেক পণ্য',
    catalogSubPrefix: 'মোট',
    catalogSubSuffix: 'টি পণ্য পাওয়া গেছে · সকল মূল্য বাংলাদেশি টাকায় (BDT)',
    searchPlaceholder: 'রাউটার, কেবল, র‍্যাম বা মডেল খুঁজুন...',
    searchClear: 'সার্চ মুছুন',
    sortFeatured: 'জনপ্রিয় পণ্য',
    sortPriceAsc: 'দাম: কম থেকে বেশি',
    sortPriceDesc: 'দাম: বেশি থেকে কম',
    sortNewest: 'নতুন পণ্য',
    allProducts: 'সব পণ্য',
    onlyInStock: 'শুধু স্টকে থাকা পণ্য',
    noProductsTitle: 'কোনো পণ্য পাওয়া যায়নি',
    noProductsSub: 'আপনার সার্চ বা ফিল্টারের সাথে মিলছে এমন কোনো পণ্য এই মুহূর্তে নেই।',
    resetFilters: 'সব ফিল্টার রিসেট করুন',

    originalFallback: 'অরিজিনাল',
    hardwareFallback: 'হার্ডওয়্যার',
    inStock: 'স্টকে আছে',
    outOfStock: 'স্টক শেষ',
    offLabel: 'ছাড়',
    addToCart: 'কার্টে যোগ করুন',
    addedToCart: 'কার্টে যোগ হয়েছে',

    close: 'বন্ধ করুন',
    qtyLabel: 'পরিমাণ',
    totalLabel: 'মোট',
    orderWhatsApp: 'হোয়াটসঅ্যাপে অর্ডার',
    techSpecs: 'টেকনিক্যাল স্পেসিফিকেশন',

    cartTitle: 'আপনার কার্ট',
    checkoutTitle: 'ডেলিভারি ও পেমেন্ট তথ্য',
    confirmedTitle: 'অর্ডার সম্পন্ন হয়েছে',
    emptyCartTitle: 'আপনার কার্ট খালি',
    emptyCartSub: 'রাউটার, সুইচ, কেবল, র‍্যাম বা হার্ড ডিস্ক কার্টে যোগ করে সহজেই অর্ডার করুন।',
    browseProducts: 'পণ্য দেখুন',
    freeQualified: 'অভিনন্দন! আপনার অর্ডারে সারাদেশে ফ্রি ডেলিভারি প্রযোজ্য হয়েছে।',
    freeRemainingPrefix: 'আরও',
    freeRemainingSuffix: 'এর পণ্য যোগ করলেই পাবেন ফ্রি ডেলিভারি।',
    deliveryZoneLabel: 'ডেলিভারি এরিয়া নির্বাচন করুন',
    insideDhaka: 'ঢাকার ভিতরে',
    outsideDhaka: 'ঢাকার বাইরে',
    freeText: 'ফ্রি',
    subtotal: 'সাবটোটাল',
    deliveryCharge: 'ডেলিভারি চার্জ',
    grandTotal: 'সর্বমোট মূল্য',
    proceedCheckout: 'অর্ডার কনফার্ম করতে এগিয়ে যান',
    confirmOrder: 'অর্ডার নিশ্চিত করুন',
    submittingOrder: 'অর্ডার জমা হচ্ছে...',

    fullName: 'পূর্ণ নাম *',
    fullNamePlaceholder: 'আপনার নাম লিখুন',
    phoneLabel: 'মোবাইল নম্বর *',
    districtLabel: 'জেলা *',
    addressLabel: 'সম্পূর্ণ ডেলিভারি ঠিকানা *',
    addressPlaceholder: 'বাসা নং, রোড নং, এলাকা, থানা...',
    paymentMethodLabel: 'পেমেন্ট পদ্ধতি',
    bkashNoLabel: 'বিকাশ নম্বর:',
    nagadNoLabel: 'নগদ নম্বর:',
    trxPlaceholder: 'ট্রানজেকশন আইডি (ঐচ্ছিক)',
    refPlaceholder: 'রেফারেন্স নম্বর (ঐচ্ছিক)',
    notesLabel: 'বিশেষ নির্দেশনা (ঐচ্ছিক)',
    notesPlaceholder: 'যেমন: ডেলিভারির আগে কল করবেন',
    emailLabel: 'ইমেইল (ঐচ্ছিক)',
    errName: 'অনুগ্রহ করে আপনার নাম লিখুন।',
    errPhone: 'সঠিক ১১ সংখ্যার মোবাইল নম্বর লিখুন।',
    errAddress: 'সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন।',
    errOrderFail: 'অর্ডার সম্পন্ন করা যায়নি, আবার চেষ্টা করুন।',
    errServer: 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে। কিছুক্ষণ পর চেষ্টা করুন।',
    thankYouTitle: 'ধন্যবাদ! অর্ডারটি গ্রহণ করা হয়েছে',
    thankYouSub: 'আমাদের টিম শীঘ্রই আপনার মোবাইল নম্বরে যোগাযোগ করে ডেলিভারি নিশ্চিত করবে।',
    orderIdLabel: 'অর্ডার আইডি',
    copyLabel: 'কপি',
    copiedLabel: 'কপি হয়েছে',
    buyerLabel: 'ক্রেতা:',
    mobileLabel: 'মোবাইল:',
    addrShortLabel: 'ঠিকানা:',
    payShortLabel: 'পেমেন্ট:',
    orderedItemsTitle: 'অর্ডারকৃত পণ্যসমূহ',
    sendReceiptWA: 'হোয়াটসঅ্যাপে রসিদ পাঠান',

    trackTitle: 'অর্ডার স্ট্যাটাস ট্র্যাক করুন',
    trackOrderId: 'অর্ডার আইডি *',
    trackPhone: 'মোবাইল নম্বর (সম্পূর্ণ ঠিকানা দেখতে ঐচ্ছিক)',
    trackBtn: 'অর্ডার খুঁজুন',
    trackSearching: 'খোঁজা হচ্ছে...',
    trackErrId: 'অর্ডার আইডি লিখুন (যেমন: WTB-1041)',
    trackErrNotFound: 'এই আইডির কোনো অর্ডার পাওয়া যায়নি।',
    trackDistrict: 'জেলা:',

    footerCats: 'পণ্য ক্যাটাগরি',
    footerContact: 'যোগাযোগ ও শোরুম',
    footerFollow: 'আমাদের সাথে যুক্ত থাকুন',
    footerWA: 'হোয়াটসঅ্যাপে মেসেজ করুন',
    footerAdmin: 'অ্যাডমিন প্যানেল',
    retry: 'পুনরায় চেষ্টা করুন',
    storeLoadErr: 'সার্ভার থেকে পণ্যের তথ্য আনা যায়নি। অনুগ্রহ করে পুনরায় চেষ্টা করুন।',
    addedToastSuffix: 'কার্টে যোগ হয়েছে',
    orderPlacedToastPrefix: 'অর্ডার',
    orderPlacedToastSuffix: 'সফলভাবে জমা হয়েছে',
    docTitleSuffix: 'স্মার্ট নেটওয়ার্কিং ও কম্পিউটার হার্ডওয়্যার স্টোর',
  },
  en: {
    brandName: 'Wi-Fi Tech BD',
    navProducts: 'Products',
    navCategories: 'Categories',
    navTrack: 'Track Order',
    navContact: 'Contact',
    navCart: 'Cart',
    whatsappTitle: 'Chat directly on WhatsApp',
    dismissNotice: 'Dismiss announcement',

    heroEyebrow: 'Stay Connected · Stay Ahead',
    heroTitleDefault: 'Smart Networking & Security Gear',
    heroSubtitleDefault: 'Routers, switches, cables, RAM, storage & IP/CCTV cameras — one trusted store.',
    heroCtaPrimary: 'Browse Products',
    heroCtaSecondary: 'Track Order',
    heroStat1: '100% Genuine Stock',
    heroStat2: '64-District Delivery',
    heroStat3: 'Expert Tech Support',
    heroBannerAlt: 'Wi-Fi Tech BD — Networking & Computer Hardware Banner',

    trust1Title: 'Fast Nationwide Delivery',
    trust1FreeSuffix: 'orders ship free',
    trust1Inside: 'Dhaka',
    trust1Outside: 'Outside',
    trust2Title: 'Cash on Delivery',
    trust2Sub: 'Inspect and pay safely upon arrival',
    trust3Title: 'Official Warranty',
    trust3Sub: 'Dependable hardware support on every order',
    trust4Title: '100% Genuine Gear',
    trust4Sub: 'ISP-tested quality for homes & offices',

    categoriesTitle: 'Shop by Category',
    categoriesSub: 'Pick the exact networking and PC hardware your setup demands',
    viewAllCategories: 'All Categories',
    itemsSuffix: ' items',

    catalogTitleAll: 'All Networking & Tech Products',
    catalogSubPrefix: 'Showing',
    catalogSubSuffix: ' products · All prices in Bangladeshi Taka (BDT)',
    searchPlaceholder: 'Search routers, cables, RAM or models...',
    searchClear: 'Clear search',
    sortFeatured: 'Featured',
    sortPriceAsc: 'Price: Low to High',
    sortPriceDesc: 'Price: High to Low',
    sortNewest: 'Newest Arrivals',
    allProducts: 'All Products',
    onlyInStock: 'In Stock Only',
    noProductsTitle: 'No products found',
    noProductsSub: 'No hardware matches your current search or category filter.',
    resetFilters: 'Reset All Filters',

    originalFallback: 'Genuine',
    hardwareFallback: 'Hardware',
    inStock: 'In Stock',
    outOfStock: 'Out of Stock',
    offLabel: 'OFF',
    addToCart: 'Add to Cart',
    addedToCart: 'Added to Cart',

    close: 'Close',
    qtyLabel: 'Qty',
    totalLabel: 'Total',
    orderWhatsApp: 'Order on WhatsApp',
    techSpecs: 'Technical Specifications',

    cartTitle: 'Your Cart',
    checkoutTitle: 'Delivery & Payment',
    confirmedTitle: 'Order Confirmed',
    emptyCartTitle: 'Your cart is empty',
    emptyCartSub: 'Add routers, switches, cables, RAM, or drives to place an order.',
    browseProducts: 'Browse Products',
    freeQualified: 'Great news! Your order qualifies for free nationwide delivery.',
    freeRemainingPrefix: 'Add',
    freeRemainingSuffix: ' more to unlock free delivery.',
    deliveryZoneLabel: 'Select Delivery Zone',
    insideDhaka: 'Inside Dhaka',
    outsideDhaka: 'Outside Dhaka',
    freeText: 'Free',
    subtotal: 'Subtotal',
    deliveryCharge: 'Delivery Fee',
    grandTotal: 'Total Payable',
    proceedCheckout: 'Proceed to Checkout',
    confirmOrder: 'Confirm Order',
    submittingOrder: 'Placing Order...',

    fullName: 'Full Name *',
    fullNamePlaceholder: 'Enter your full name',
    phoneLabel: 'Mobile Number *',
    districtLabel: 'District *',
    addressLabel: 'Full Delivery Address *',
    addressPlaceholder: 'House no., road, area, thana...',
    paymentMethodLabel: 'Payment Method',
    bkashNoLabel: 'bKash Number:',
    nagadNoLabel: 'Nagad Number:',
    trxPlaceholder: 'Transaction ID (optional)',
    refPlaceholder: 'Reference number (optional)',
    notesLabel: 'Delivery Notes (optional)',
    notesPlaceholder: 'e.g., Please call before delivery',
    emailLabel: 'Email (optional)',
    errName: 'Please enter your full name.',
    errPhone: 'Please enter a valid 11-digit mobile number.',
    errAddress: 'Please enter your complete delivery address.',
    errOrderFail: 'Could not complete your order. Please try again.',
    errServer: 'Unable to reach the server. Please try again shortly.',
    thankYouTitle: 'Thank you! Order received',
    thankYouSub: 'Our team will contact your mobile number shortly to confirm dispatch.',
    orderIdLabel: 'Order ID',
    copyLabel: 'Copy',
    copiedLabel: 'Copied',
    buyerLabel: 'Customer:',
    mobileLabel: 'Mobile:',
    addrShortLabel: 'Address:',
    payShortLabel: 'Payment:',
    orderedItemsTitle: 'Ordered Items',
    sendReceiptWA: 'Send Receipt on WhatsApp',

    trackTitle: 'Track Your Order',
    trackOrderId: 'Order ID *',
    trackPhone: 'Mobile Number (optional for full address)',
    trackBtn: 'Track Order',
    trackSearching: 'Searching...',
    trackErrId: 'Enter an Order ID (e.g. WTB-1041)',
    trackErrNotFound: 'No order found with that ID.',
    trackDistrict: 'District:',

    footerCats: 'Product Categories',
    footerContact: 'Contact & Showroom',
    footerFollow: 'Follow & Connect',
    footerWA: 'Message on WhatsApp',
    footerAdmin: 'Admin Panel',
    retry: 'Retry',
    storeLoadErr: 'Could not load store products from the server. Please try again.',
    addedToastSuffix: 'added to cart',
    orderPlacedToastPrefix: 'Order',
    orderPlacedToastSuffix: 'placed successfully',
    docTitleSuffix: 'Smart Networking & Computer Hardware Store',
  },
} as const;
