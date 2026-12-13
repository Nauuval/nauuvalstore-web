export type ProductCategory = 
  | 'JOKI FISCH'
  | 'JOKI BLOX FRUIT'
  | 'KEBUTUHAN FISCH'
  | 'KEBUTUHAN BLOX FRUIT';

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  description?: string;
  price: number; // Harga jual / harga setelah promo
  original_price?: number | null; // Harga awal sebelum promo
  is_discount: boolean; // Menandakan Produk Promo
  stock: number;
  image_url?: string;
  features?: string[];
  is_active: boolean;
  sort_order?: number;
  created_at?: string;
  updated_at?: string;
}

export interface StoreSettings {
  id: string;
  store_name: string;
  tagline: string;
  wa_number: string;
  wa_channel_url: string;
  wa_group_url: string;
  announcement: string;
  admin_pin: string;
  // QR Payment Images (DANA Bisnis untuk Lokal, GoPay Merchant untuk Luar Negeri)
  qr_dana_url?: string;
  qr_gopay_url?: string;
  // WhatsApp Auto Notification Templates
  msg_template_queued?: string;
  msg_template_on_process?: string;
  msg_template_completed?: string;
  updated_at?: string;
}

export type LeadStatus = 'PENDING' | 'QUEUED' | 'ON_PROCESS' | 'COMPLETED' | 'CANCELLED';

export interface LeadOrder {
  id: string;
  customer_name: string;
  wa_number: string;
  country_code: 'ID' | 'MY' | 'SG' | 'TH' | 'OTHER';
  service_name: string;
  category: ProductCategory;
  price: number; // in IDR
  currency: 'IDR' | 'MYR' | 'SGD';
  price_formatted?: string;
  status: LeadStatus;
  is_repeat_customer?: boolean;
  roblox_username?: string;
  notes?: string;
  notify_customer?: boolean;
  created_at: string;
  updated_at?: string;
}

export interface DailyVisit {
  date: string; // YYYY-MM-DD
  count: number;
}

export interface VisitorAnalytics {
  today: number;
  thisWeek: number;
  thisMonth: number;
  total: number;
  dailyHistory: DailyVisit[];
}

export interface TransactionProof {
  id: string;
  buyer_name: string;
  service_name: string;
  category: ProductCategory;
  amount: number;
  date: string;
  image_url: string;
  rating: number;
  notes?: string;
  created_at?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface CheckoutStockItem {
  productId: string;
  quantity: number;
}

export interface CheckoutStockLog {
  id: string;
  order_code: string;
  product_id: string;
  product_name: string;
  quantity: number;
  stock_before: number;
  stock_after: number;
  payment_region?: string;
  source: 'DIRECT' | 'CART';
  status: 'DEDUCTED' | 'RESTORED';
  created_at: string;
}
