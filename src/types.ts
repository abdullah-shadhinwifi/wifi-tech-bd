export interface ProductSpec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  categoryId: string;
  brand: string;
  model?: string;
  priceBDT: number;
  compareAtPriceBDT?: number;
  stock: number;
  warranty: string;
  unit: string;
  featured: boolean;
  isActive: boolean;
  images: string[];
  shortDescription: string;
  description: string;
  specs: ProductSpec[];
  createdAt?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
}

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Packing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'Cash on Delivery' | 'bKash' | 'Nagad' | 'Bank Transfer';

export interface OrderItem {
  productId: string;
  name: string;
  sku: string;
  unitPriceBDT: number;
  quantity: number;
  imageUrl: string;
}

export interface Order {
  id: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  district: string;
  address: string;
  deliveryZone: 'inside_dhaka' | 'outside_dhaka';
  deliveryFeeBDT: number;
  subtotalBDT: number;
  totalBDT: number;
  paymentMethod: PaymentMethod;
  paymentSenderRef?: string;
  notes?: string;
  items: OrderItem[];
  status: OrderStatus;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  description: string;
  announcementEnabled: boolean;
  announcementText: string;
  heroTitle: string;
  heroTitleEn?: string;
  heroSubtitle: string;
  heroSubtitleEn?: string;
  heroImageUrl: string;
  heroBgImageUrl?: string;
  heroBgColor?: string;
  heroBgColorEnd?: string;
  heroTextColor?: string;
  heroShowSideImage?: boolean;
  heroPrimaryCta: string;
  heroPrimaryCtaEn?: string;
  heroSecondaryCta?: string;
  heroSecondaryCtaEn?: string;
  globalBgColor?: string;
  globalBgImageUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  trustItems?: Array<{
    title: string;
    subtitle: string;
    titleEn?: string;
    subtitleEn?: string;
  }>;
  logoType: 'badge' | 'image';
  logoUrl: string;
  logoText: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  address: string;
  businessHours: string;
  deliveryFeeInsideDhakaBDT: number;
  deliveryFeeOutsideDhakaBDT: number;
  freeDeliveryThresholdBDT: number;
  bkashNumber: string;
  nagadNumber: string;
  bankDetails: string;
  facebookUrl?: string;
  youtubeUrl?: string;
  footerCopyright: string;
}

export interface StoreAnalytics {
  totalVisitors: number;
  totalOrders: number;
  whatsappClicks: number;
  recentActivity: Array<{
    id: string;
    action: string;
    details: string;
    timestamp: string;
  }>;
}

export interface CartItem {
  product: Product;
  quantity: number;
}
