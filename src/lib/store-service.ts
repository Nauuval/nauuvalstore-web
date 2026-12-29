import { Product, StoreSettings, TransactionProof, CartItem, LeadOrder, LeadStatus } from '@/types';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';
import { INITIAL_PRODUCTS, INITIAL_SETTINGS, INITIAL_TRANSACTIONS, INITIAL_LEADS } from './mock-data';

const LOCAL_PRODUCTS_KEY = 'nauuvalstore_products_v3';
const LOCAL_PRODUCTS_INITIALIZED_KEY = 'nauuvalstore_prod_init_flag_v3';
const LOCAL_SETTINGS_KEY = 'nauuvalstore_settings_v2';
const LOCAL_TRANSACTIONS_KEY = 'nauuvalstore_transactions_v2';
const LOCAL_TRANSACTIONS_INITIALIZED_KEY = 'nauuvalstore_trx_init_flag_v3';
const LOCAL_LEADS_KEY = 'nauuvalstore_leads_v2';
const LOCAL_LEADS_INITIALIZED_KEY = 'nauuvalstore_leads_init_flag_v2';
const LOCAL_EVENT_NAME = 'nauuvalstore_store_update';

// Format angka ke format Rupiah
export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Dynamic Indonesian Relative Time Formatter for Reviews / Testimonials
 * Automatically computes "Baru saja", "Hari ini", "Kemarin", "X hari lalu", "X minggu lalu"
 * based on review creation timestamp to ensure dates are always synchronized and never frozen.
 */
export function formatReviewDate(
  dateStr?: string,
  createdAt?: string,
  id?: string
): string {
  let dateObj: Date | null = null;

  // 1. Try to parse createdAt ISO timestamp
  if (createdAt) {
    const parsed = new Date(createdAt);
    if (!isNaN(parsed.getTime())) {
      dateObj = parsed;
    }
  }

  // 2. If no valid createdAt, try extracting timestamp from ID (e.g., trx_1730310000000_abc)
  if (!dateObj && id && id.startsWith('trx_')) {
    const parts = id.split('_');
    if (parts.length >= 2) {
      const timestamp = parseInt(parts[1], 10);
      if (!isNaN(timestamp) && timestamp > 1600000000000 && timestamp < 3000000000000) {
        dateObj = new Date(timestamp);
      }
    }
  }

  // 3. If no dateObj yet, check if dateStr is an ISO date string
  if (!dateObj && dateStr) {
    const lower = dateStr.trim().toLowerCase();
    // If it's already a manual relative phrase that isn't "hari ini", keep it if no real timestamp exists
    if (lower === 'kemarin' || lower.includes('lalu')) {
      return dateStr;
    }
    if (lower !== 'hari ini') {
      const parsed = new Date(dateStr);
      if (!isNaN(parsed.getTime())) {
        dateObj = parsed;
      }
    }
  }

  // 4. If we have a valid Date object, compute relative difference in local days
  if (dateObj) {
    const now = new Date();
    const diffMs = now.getTime() - dateObj.getTime();

    // Reset both to midnight to compare calendar days accurately
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfTarget = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()).getTime();
    const diffCalendarDays = Math.round((startOfToday - startOfTarget) / (1000 * 60 * 60 * 24));

    if (diffCalendarDays <= 0) {
      // Created today or clock slightly ahead
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      if (diffHours < 1) {
        const diffMinutes = Math.max(1, Math.floor(diffMs / (1000 * 60)));
        return diffMinutes <= 3 ? 'Baru saja' : `${diffMinutes} menit lalu`;
      }
      return 'Hari ini';
    }

    if (diffCalendarDays === 1) {
      return 'Kemarin';
    }

    if (diffCalendarDays >= 2 && diffCalendarDays <= 6) {
      return `${diffCalendarDays} hari lalu`;
    }

    if (diffCalendarDays >= 7 && diffCalendarDays <= 29) {
      const weeks = Math.floor(diffCalendarDays / 7);
      return `${weeks} minggu lalu`;
    }

    // Over 30 days: format as Indonesian date string, e.g. "28 Okt 2026"
    const MONTHS_ID = [
      'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
      'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'
    ];
    const day = dateObj.getDate();
    const month = MONTHS_ID[dateObj.getMonth()];
    const year = dateObj.getFullYear();
    return `${day} ${month} ${year}`;
  }

  // Fallback
  return dateStr || 'Hari ini';
}

// Helper local storage
export function getLocalProducts(): Product[] {
  if (typeof window === 'undefined') return [];
  try {
    const initialized = localStorage.getItem(LOCAL_PRODUCTS_INITIALIZED_KEY);
    const raw = localStorage.getItem(LOCAL_PRODUCTS_KEY);

    // Smooth migration: if user previously modified/saved products in v2, preserve it!
    if (!initialized) {
      const v2Raw = localStorage.getItem('nauuvalstore_products_v2');
      if (v2Raw) {
        localStorage.setItem(LOCAL_PRODUCTS_INITIALIZED_KEY, 'true');
        localStorage.setItem(LOCAL_PRODUCTS_KEY, v2Raw);
        return JSON.parse(v2Raw);
      }
      localStorage.setItem(LOCAL_PRODUCTS_INITIALIZED_KEY, 'true');
      localStorage.setItem(LOCAL_PRODUCTS_KEY, JSON.stringify(INITIAL_PRODUCTS));
      return INITIAL_PRODUCTS;
    }

    if (raw !== null) {
      return JSON.parse(raw);
    }
    return [];
  } catch {
    return [];
  }
}

export function setLocalProducts(products: Product[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_PRODUCTS_INITIALIZED_KEY, 'true');
    localStorage.setItem(LOCAL_PRODUCTS_KEY, JSON.stringify(products));
    window.dispatchEvent(new CustomEvent(LOCAL_EVENT_NAME, { detail: { type: 'products', data: products } }));
  } catch (e) {
    console.error('Error saving local products', e);
  }
}

function getLocalSettings(): StoreSettings {
  if (typeof window === 'undefined') return INITIAL_SETTINGS;
  try {
    const raw = localStorage.getItem(LOCAL_SETTINGS_KEY);
    if (!raw) {
      localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(INITIAL_SETTINGS));
      return INITIAL_SETTINGS;
    }
    return JSON.parse(raw);
  } catch {
    return INITIAL_SETTINGS;
  }
}

function setLocalSettings(settings: StoreSettings): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(settings));
    window.dispatchEvent(new CustomEvent(LOCAL_EVENT_NAME, { detail: { type: 'settings', data: settings } }));
  } catch (e) {
    console.error('Error saving local settings', e);
  }
}

function getLocalTransactions(): TransactionProof[] {
  if (typeof window === 'undefined') return [];
  try {
    const initialized = localStorage.getItem(LOCAL_TRANSACTIONS_INITIALIZED_KEY);
    const raw = localStorage.getItem(LOCAL_TRANSACTIONS_KEY);

    if (!initialized) {
      localStorage.setItem(LOCAL_TRANSACTIONS_INITIALIZED_KEY, 'true');
      localStorage.setItem(LOCAL_TRANSACTIONS_KEY, JSON.stringify(INITIAL_TRANSACTIONS));
      return INITIAL_TRANSACTIONS;
    }

    if (raw !== null) {
      return JSON.parse(raw);
    }
    return [];
  } catch {
    return [];
  }
}

function setLocalTransactions(transactions: TransactionProof[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_TRANSACTIONS_INITIALIZED_KEY, 'true');
    localStorage.setItem(LOCAL_TRANSACTIONS_KEY, JSON.stringify(transactions));
    window.dispatchEvent(new CustomEvent(LOCAL_EVENT_NAME, { detail: { type: 'transactions', data: transactions } }));
  } catch (e) {
    console.error('Error saving local transactions', e);
  }
}

function getLocalLeads(): LeadOrder[] {
  if (typeof window === 'undefined') return [];
  try {
    const initialized = localStorage.getItem(LOCAL_LEADS_INITIALIZED_KEY);
    const raw = localStorage.getItem(LOCAL_LEADS_KEY);

    if (!initialized) {
      localStorage.setItem(LOCAL_LEADS_INITIALIZED_KEY, 'true');
      localStorage.setItem(LOCAL_LEADS_KEY, JSON.stringify(INITIAL_LEADS));
      return INITIAL_LEADS;
    }

    if (raw !== null) {
      return JSON.parse(raw);
    }
    return [];
  } catch {
    return [];
  }
}

function setLocalLeads(leads: LeadOrder[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_LEADS_INITIALIZED_KEY, 'true');
    localStorage.setItem(LOCAL_LEADS_KEY, JSON.stringify(leads));
    window.dispatchEvent(new CustomEvent(LOCAL_EVENT_NAME, { detail: { type: 'leads', data: leads } }));
  } catch (e) {
    console.error('Error saving local leads', e);
  }
}

// --- PROMO & STOREFRONT VISIBILITY HELPERS ---

export function isPromoProduct(
  p: Pick<Product, 'is_discount' | 'original_price' | 'price'>
): boolean {
  return Boolean(
    p.is_discount || (p.original_price && Number(p.original_price) > Number(p.price))
  );
}

/** Promo yang masih aktif & ready stok (> 0) */
export function isActivePromoProduct(
  p: Pick<Product, 'is_active' | 'stock' | 'is_discount' | 'original_price' | 'price'>
): boolean {
  return Boolean(p.is_active && Number(p.stock) > 0 && isPromoProduct(p));
}

/** Produk yang tampil di halaman depan (tetap tampil walau stok 0, dan otomatis diurutkan ke paling belakang) */
export function isVisibleOnStorefront(
  p: Pick<Product, 'is_active'>
): boolean {
  return Boolean(p.is_active);
}

const RESTORE_OOS_ACTIVE_KEY = 'nauuvalstore_restore_oos_active_v1';

// --- API / SERVICE FUNCTIONS ---

export async function getProducts(): Promise<Product[]> {
  const supabase = getSupabaseClient();
  const now = new Date().toISOString();
  const shouldRestoreAutoHidden =
    typeof window !== 'undefined' && !localStorage.getItem(RESTORE_OOS_ACTIVE_KEY);

  if (supabase) {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('sort_order', { ascending: true });

    if (!error && data) {
      const list = data as Product[];
      const expiredPromoIds: string[] = [];
      const restoreActiveIds: string[] = [];

      // Item promo yang stoknya sudah habis (<= 0): hanya hapus label promo saja, tetap aktif agar tampil di paling belakang
      const normalized = list.map((p) => {
        const isOut = Number(p.stock) <= 0;
        if (isOut && isPromoProduct(p)) {
          expiredPromoIds.push(p.id);
          return {
            ...p,
            stock: 0,
            is_discount: false,
            original_price: null,
            is_active: true,
            updated_at: now,
          };
        }
        if (shouldRestoreAutoHidden && isOut && !p.is_active) {
          restoreActiveIds.push(p.id);
          return {
            ...p,
            is_active: true,
            updated_at: now,
          };
        }
        return p;
      });

      if (expiredPromoIds.length > 0) {
        void supabase
          .from('products')
          .update({
            stock: 0,
            is_discount: false,
            original_price: null,
            is_active: true,
            updated_at: now,
          })
          .in('id', expiredPromoIds);
      }

      if (restoreActiveIds.length > 0) {
        void supabase
          .from('products')
          .update({
            is_active: true,
            updated_at: now,
          })
          .in('id', restoreActiveIds);
      }

      if (shouldRestoreAutoHidden && typeof window !== 'undefined') {
        try {
          localStorage.setItem(RESTORE_OOS_ACTIVE_KEY, 'true');
        } catch {
          // ignore
        }
      }

      setLocalProducts(normalized);
      return normalized;
    }
  }

  // Fallback to local storage (tetap bersihkan label promo habis & pulihkan item yang sempat tersembunyi)
  const local = getLocalProducts();
  let changed = false;
  const normalizedLocal = local.map((p) => {
    const isOut = Number(p.stock) <= 0;
    if (isOut && isPromoProduct(p)) {
      changed = true;
      return {
        ...p,
        stock: 0,
        is_discount: false,
        original_price: null,
        is_active: true,
        updated_at: now,
      };
    }
    if (shouldRestoreAutoHidden && isOut && !p.is_active) {
      changed = true;
      return {
        ...p,
        is_active: true,
        updated_at: now,
      };
    }
    return p;
  });

  if (shouldRestoreAutoHidden && typeof window !== 'undefined') {
    try {
      localStorage.setItem(RESTORE_OOS_ACTIVE_KEY, 'true');
    } catch {
      // ignore
    }
  }

  if (changed) {
    setLocalProducts(normalizedLocal);
  }
  return normalizedLocal;
}

export async function getStoreSettings(): Promise<StoreSettings> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('store_settings')
      .select('*')
      .eq('id', 'general')
      .single();

    if (!error && data) {
      const local = getLocalSettings();
      const merged: StoreSettings = {
        ...(data as StoreSettings),
        wa_blacklist_url:
          (data as StoreSettings).wa_blacklist_url !== undefined
            ? (data as StoreSettings).wa_blacklist_url
            : (local.wa_blacklist_url || ''),
      };
      setLocalSettings(merged);
      return merged;
    }
  }

  return getLocalSettings();
}

export async function updateProductStock(id: string, newStock: number): Promise<boolean> {
  const stockVal = Math.max(0, Math.floor(newStock));
  const supabase = getSupabaseClient();
  const now = new Date().toISOString();
  let success = true;

  const localProducts = getLocalProducts();
  const existingLocal = localProducts.find((p) => p.id === id);

  let wasPromo = existingLocal ? isPromoProduct(existingLocal) : false;
  let wasInactive = existingLocal ? !existingLocal.is_active : false;

  if (supabase) {
    // Cek kondisi terbaru di Supabase untuk mengetahui apakah item merupakan promo / nonaktif
    const { data: currentRow } = await supabase
      .from('products')
      .select('id, stock, price, original_price, is_discount, is_active')
      .eq('id', id)
      .single();

    if (currentRow) {
      wasPromo = isPromoProduct({
        is_discount: Boolean(currentRow.is_discount),
        original_price: currentRow.original_price,
        price: Number(currentRow.price ?? 0),
      });
      wasInactive = !currentRow.is_active;
    }
  }

  const shouldExpirePromo = stockVal <= 0 && wasPromo;
  const shouldReactivate = stockVal > 0 && wasInactive;

  const updateFields: Record<string, unknown> = {
    stock: stockVal,
    updated_at: now,
  };

  if (shouldExpirePromo) {
    // Hanya hapus label promo saja, jangan disembunyikan — otomatis tampil di urutan paling belakang
    updateFields.is_discount = false;
    updateFields.original_price = null;
  } else if (shouldReactivate) {
    updateFields.is_active = true;
  }

  if (supabase) {
    const { error } = await supabase
      .from('products')
      .update(updateFields)
      .eq('id', id);

    if (error) {
      console.error('Supabase stock update error:', error);
      success = false;
    }
  }

  // Always update local cache
  const updated = localProducts.map((p) => {
    if (p.id !== id) return p;
    if (shouldExpirePromo) {
      return {
        ...p,
        stock: 0,
        is_discount: false,
        original_price: null,
        updated_at: now,
      };
    }
    if (shouldReactivate) {
      return {
        ...p,
        stock: stockVal,
        is_active: true,
        updated_at: now,
      };
    }
    return { ...p, stock: stockVal, updated_at: now };
  });
  setLocalProducts(updated);
  return success;
}

export interface CheckoutStockItem {
  productId: string;
  quantity: number;
}

export interface CheckoutStockResult {
  success: boolean;
  updatedProducts: Product[];
  outOfStockIds: string[];
}

/**
 * Kurangi stok produk secara otomatis saat pembeli melakukan checkout langsung dari web.
 * Mengambil stok terbaru dari Supabase terlebih dahulu untuk mencegah race condition,
 * melakukan update stok atomik (optimistic concurrency), menghapus status promo +
 * menyembunyikan dari halaman depan jika item promo habis, lalu menyinkronkan ke cache lokal.
 */
export async function checkoutAndDeductStock(
  items: CheckoutStockItem[]
): Promise<CheckoutStockResult> {
  // Gabungkan qty jika ada ID produk yang sama
  const qtyMap = new Map<string, number>();
  items.forEach((item) => {
    const qty = Math.max(0, Math.floor(item.quantity || 0));
    if (item.productId && qty > 0) {
      qtyMap.set(item.productId, (qtyMap.get(item.productId) || 0) + qty);
    }
  });

  if (qtyMap.size === 0) {
    return {
      success: true,
      updatedProducts: getLocalProducts(),
      outOfStockIds: [],
    };
  }

  const supabase = getSupabaseClient();
  const now = new Date().toISOString();
  const updatedStateMap: Record<
    string,
    { stock: number; expiredPromo: boolean }
  > = {};
  const outOfStockIds: string[] = [];
  let allSuccess = true;

  if (supabase && isSupabaseConfigured()) {
    for (const [productId, requestedQty] of qtyMap.entries()) {
      let itemHandled = false;

      // Maksimal 2 percobaan jika ada checkout bersamaan (optimistic concurrency)
      for (let attempt = 0; attempt < 2; attempt++) {
        const { data: currentRow, error: fetchError } = await supabase
          .from('products')
          .select('id, stock, price, original_price, is_discount, is_active')
          .eq('id', productId)
          .single();

        if (fetchError || !currentRow) {
          allSuccess = false;
          break;
        }

        const currentStock = Math.max(0, Number(currentRow.stock ?? 0));
        const wasPromo = isPromoProduct({
          is_discount: Boolean(currentRow.is_discount),
          original_price: currentRow.original_price,
          price: Number(currentRow.price ?? 0),
        });

        if (currentStock <= 0) {
          outOfStockIds.push(productId);
          if (wasPromo) {
            await supabase
              .from('products')
              .update({
                stock: 0,
                is_discount: false,
                original_price: null,
                updated_at: now,
              })
              .eq('id', productId);
          }
          updatedStateMap[productId] = { stock: 0, expiredPromo: wasPromo };
          itemHandled = true;
          break;
        }

        const nextStock = Math.max(0, currentStock - requestedQty);
        const expiredPromo = nextStock <= 0 && wasPromo;

        const updatePayload: Record<string, unknown> = {
          stock: nextStock,
          updated_at: now,
        };
        if (expiredPromo) {
          // Hanya hapus label promo saja, item tetap tampil di urutan paling belakang
          updatePayload.is_discount = false;
          updatePayload.original_price = null;
        }

        const { data: updatedRows, error: updateError } = await supabase
          .from('products')
          .update(updatePayload)
          .eq('id', productId)
          .eq('stock', currentStock)
          .select('id, stock');

        if (updateError) {
          console.error('Supabase checkout stock deduction error:', updateError);
          allSuccess = false;
          break;
        }

        if (updatedRows && updatedRows.length > 0) {
          updatedStateMap[productId] = { stock: nextStock, expiredPromo };
          itemHandled = true;
          break;
        }
      }

      if (!itemHandled && updatedStateMap[productId] === undefined) {
        allSuccess = false;
      }
    }
  }

  // Selalu sinkronkan cache lokal & trigger event pembaruan UI seketika
  const localProducts = getLocalProducts();
  const updatedProducts = localProducts.map((p) => {
    const dbState = updatedStateMap[p.id];
    if (dbState !== undefined) {
      if (dbState.expiredPromo) {
        return {
          ...p,
          stock: 0,
          is_discount: false,
          original_price: null,
          updated_at: now,
        };
      }
      return { ...p, stock: dbState.stock, updated_at: now };
    }

    const localQty = qtyMap.get(p.id);
    if (localQty && (!supabase || !isSupabaseConfigured())) {
      const nextLocalStock = Math.max(0, p.stock - localQty);
      if (p.stock <= 0) outOfStockIds.push(p.id);
      const expiredPromo = nextLocalStock <= 0 && isPromoProduct(p);
      if (expiredPromo) {
        return {
          ...p,
          stock: 0,
          is_discount: false,
          original_price: null,
          updated_at: now,
        };
      }
      return { ...p, stock: nextLocalStock, updated_at: now };
    }
    return p;
  });

  setLocalProducts(updatedProducts);

  return {
    success: allSuccess,
    updatedProducts,
    outOfStockIds,
  };
}

export async function saveProduct(product: Partial<Product> & { name: string }): Promise<Product | null> {
  const supabase = getSupabaseClient();

  const stockVal = Math.max(0, Math.floor(product.stock ?? 0));
  const rawIsDiscount =
    product.original_price && product.original_price > (product.price ?? 0)
      ? true
      : Boolean(product.is_discount);

  // Jika item promo disimpan dengan stok 0, hanya hapus label promo saja — tetap tampil di paling belakang
  const isExpiredPromo = stockVal <= 0 && rawIsDiscount;
  const finalIsDiscount = isExpiredPromo ? false : rawIsDiscount;
  const finalOriginalPrice = isExpiredPromo ? null : (product.original_price ?? null);
  const finalIsActive = product.is_active ?? true;

  const payload: Product = {
    id: product.id || `prod_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    name: product.name,
    category: product.category || 'JOKI FISCH',
    description: product.description || '',
    price: product.price ?? 0,
    original_price: finalOriginalPrice,
    is_discount: finalIsDiscount,
    stock: stockVal,
    image_url: product.image_url || '',
    features: product.features || [],
    is_active: finalIsActive,
    sort_order: product.sort_order ?? 0,
    updated_at: new Date().toISOString(),
  };

  let savedData = payload;

  if (supabase) {
    const { data, error } = await supabase
      .from('products')
      .upsert(payload)
      .select()
      .single();

    if (!error && data) {
      savedData = data as Product;
    } else if (error) {
      console.error('Supabase upsert product error:', error);
    }
  }

  // Always keep local storage updated in sync
  const products = getLocalProducts();
  const exists = products.some((p) => p.id === savedData.id);
  const updated = exists
    ? products.map((p) => (p.id === savedData.id ? savedData : p))
    : [savedData, ...products];

  setLocalProducts(updated);
  return savedData;
}

export async function deleteProduct(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  let success = true;

  if (supabase) {
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) {
      console.error('Supabase delete error:', error);
      success = false;
    }
  }

  // Always keep local cache updated in sync
  const products = getLocalProducts();
  const updated = products.filter((p) => p.id !== id);
  setLocalProducts(updated);

  return success;
}

export function normalizeExternalUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export async function saveStoreSettings(settings: StoreSettings): Promise<boolean> {
  const now = new Date().toISOString();
  const normalized: StoreSettings = {
    ...settings,
    id: settings.id || 'general',
    wa_channel_url: normalizeExternalUrl(settings.wa_channel_url),
    wa_group_url: normalizeExternalUrl(settings.wa_group_url),
    wa_blacklist_url: normalizeExternalUrl(settings.wa_blacklist_url),
    updated_at: now,
  };

  let savedToCloud = true;
  const supabase = getSupabaseClient();
  if (supabase && isSupabaseConfigured()) {
    const { error } = await supabase
      .from('store_settings')
      .upsert(normalized);

    if (error) {
      // Fallback 1: kolom inti + wa_blacklist_url (jika kolom QR / template belum dibuat)
      const coreWithBlacklist = {
        id: normalized.id,
        store_name: normalized.store_name,
        tagline: normalized.tagline,
        wa_number: normalized.wa_number,
        wa_channel_url: normalized.wa_channel_url,
        wa_group_url: normalized.wa_group_url,
        wa_blacklist_url: normalized.wa_blacklist_url,
        announcement: normalized.announcement,
        admin_pin: normalized.admin_pin,
        updated_at: now,
      };
      const { error: retryError } = await supabase
        .from('store_settings')
        .upsert(coreWithBlacklist);

      if (retryError) {
        // Fallback 2: kolom inti lama (jika kolom wa_blacklist_url belum ditambahkan ke tabel Supabase)
        const corePayload = {
          id: normalized.id,
          store_name: normalized.store_name,
          tagline: normalized.tagline,
          wa_number: normalized.wa_number,
          wa_channel_url: normalized.wa_channel_url,
          wa_group_url: normalized.wa_group_url,
          announcement: normalized.announcement,
          admin_pin: normalized.admin_pin,
          updated_at: now,
        };
        const { error: fallbackError } = await supabase
          .from('store_settings')
          .upsert(corePayload);

        if (fallbackError) {
          console.error('Supabase settings update error:', fallbackError);
          savedToCloud = false;
        }
      }
    }
  }

  setLocalSettings(normalized);
  return savedToCloud;
}

// --- TRANSACTION PROOFS SERVICE ---

export async function getTransactionProofs(): Promise<TransactionProof[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('transaction_proofs')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setLocalTransactions(data as TransactionProof[]);
      return data as TransactionProof[];
    }
  }

  return getLocalTransactions();
}

export async function saveTransactionProof(proof: Partial<TransactionProof> & { buyer_name: string; service_name: string }): Promise<TransactionProof | null> {
  const supabase = getSupabaseClient();
  const payload: TransactionProof = {
    id: proof.id || `trx_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    buyer_name: proof.buyer_name,
    service_name: proof.service_name,
    category: proof.category || 'JOKI FISCH',
    amount: proof.amount ?? 0,
    date: proof.date || 'Hari ini',
    image_url: proof.image_url || '',
    rating: proof.rating ?? 5,
    notes: proof.notes || '',
    created_at: proof.created_at || new Date().toISOString(),
  };

  if (supabase) {
    const { data, error } = await supabase
      .from('transaction_proofs')
      .upsert(payload)
      .select()
      .single();

    if (!error && data) {
      return data as TransactionProof;
    }
  }

  const current = getLocalTransactions();
  const exists = current.some((t) => t.id === payload.id);
  const updated = exists ? current.map((t) => (t.id === payload.id ? payload : t)) : [payload, ...current];
  setLocalTransactions(updated);
  return payload;
}

export async function deleteTransactionProof(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  let success = true;

  if (supabase) {
    const { error } = await supabase.from('transaction_proofs').delete().eq('id', id);
    if (error) {
      console.error('Supabase delete trx error:', error);
      success = false;
    }
  }

  const current = getLocalTransactions();
  const updated = current.filter((t) => t.id !== id);
  setLocalTransactions(updated);
  return success;
}

// ==========================================
// --- LEADS & ORDER QUEUE SERVICES ---
// ==========================================

export function detectCountryFromPhone(phone: string): 'ID' | 'MY' | 'SG' | 'TH' | 'OTHER' {
  const clean = phone.replace(/[^0-9]/g, '');
  if (clean.startsWith('60')) return 'MY';
  if (clean.startsWith('65')) return 'SG';
  if (clean.startsWith('66')) return 'TH';
  if (clean.startsWith('62') || clean.startsWith('08')) return 'ID';
  return 'OTHER';
}

export function formatCleanInternationalPhone(phone: string): string {
  let clean = (phone || '').replace(/[^0-9]/g, '');
  if (clean.startsWith('08')) {
    clean = '628' + clean.slice(2);
  } else if (clean.startsWith('8') && clean.length >= 9 && clean.length <= 13) {
    clean = '62' + clean;
  } else if (clean.startsWith('01') && clean.length >= 10) {
    clean = '601' + clean.slice(2);
  }
  return clean;
}

export async function getLeadOrders(): Promise<LeadOrder[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('lead_orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setLocalLeads(data as LeadOrder[]);
      return data as LeadOrder[];
    }
  }

  return getLocalLeads();
}

export async function saveLeadOrder(
  lead: Partial<LeadOrder> & {
    customer_name: string;
    wa_number: string;
    service_name: string;
    price: number;
  }
): Promise<LeadOrder | null> {
  const supabase = getSupabaseClient();
  const country = lead.country_code || detectCountryFromPhone(lead.wa_number);
  const currency = lead.currency || (country === 'MY' ? 'MYR' : country === 'SG' ? 'SGD' : 'IDR');

  // Format price display
  let priceFormatted = lead.price_formatted;
  if (!priceFormatted) {
    if (currency === 'MYR') {
      priceFormatted = `RM ${(lead.price / 3550).toFixed(1)}`;
    } else if (currency === 'SGD') {
      priceFormatted = `S$ ${(lead.price / 11800).toFixed(2)}`;
    } else {
      priceFormatted = formatRupiah(lead.price);
    }
  }

  const payload: LeadOrder = {
    id: lead.id || `lead_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    customer_name: lead.customer_name.trim(),
    wa_number: formatCleanInternationalPhone(lead.wa_number),
    country_code: country,
    service_name: lead.service_name.trim(),
    category: lead.category || 'JOKI FISCH',
    price: lead.price,
    currency,
    price_formatted: priceFormatted,
    status: lead.status || 'QUEUED',
    is_repeat_customer: Boolean(lead.is_repeat_customer),
    roblox_username: lead.roblox_username?.trim() || '',
    notes: lead.notes || '',
    notify_customer: lead.notify_customer !== false,
    created_at: lead.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  if (supabase) {
    const { data, error } = await supabase
      .from('lead_orders')
      .upsert(payload)
      .select()
      .single();

    if (!error && data) {
      const current = getLocalLeads();
      const updated = current.some((l) => l.id === payload.id)
        ? current.map((l) => (l.id === payload.id ? (data as LeadOrder) : l))
        : [data as LeadOrder, ...current];
      setLocalLeads(updated);
      return data as LeadOrder;
    }
  }

  const current = getLocalLeads();
  const exists = current.some((l) => l.id === payload.id);
  const updated = exists
    ? current.map((l) => (l.id === payload.id ? payload : l))
    : [payload, ...current];
  setLocalLeads(updated);
  return payload;
}

export async function deleteLeadOrder(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  let success = true;

  if (supabase) {
    const { error } = await supabase.from('lead_orders').delete().eq('id', id);
    if (error) {
      console.error('Supabase delete lead error:', error);
      success = false;
    }
  }

  const current = getLocalLeads();
  const updated = current.filter((l) => l.id !== id);
  setLocalLeads(updated);
  return success;
}

export async function updateLeadStatus(id: string, status: LeadStatus): Promise<LeadOrder | null> {
  const current = getLocalLeads();
  const target = current.find((l) => l.id === id);
  if (!target) return null;

  const updatedLead: LeadOrder = {
    ...target,
    status,
    updated_at: new Date().toISOString(),
  };

  return saveLeadOrder(updatedLead);
}

// Generate pre-filled WhatsApp notification message from template
export function buildLeadNotificationMessage(
  lead: LeadOrder,
  status: LeadStatus,
  settings: StoreSettings
): string {
  let template = '';

  if (status === 'QUEUED') {
    template = settings.msg_template_queued ||
      `👋 Halo kak {nama}!\n\nPesanan Anda telah resmi tercatat di sistem NauuvalStore:\n📦 Layanan: {layanan}\n💰 Total: {nominal}\n⚡ Status: PERLU DIPROSES / DALAM ANTREAN ⏳\n\nPesanan Anda sudah masuk dalam daftar antrean joki kami. Mohon ditunggu ya kak, admin/worker kami akan segera memulai pengerjaan akun Anda. Kami akan menginfokan kembali begitu proses joki dimulai! 🙏`;
  } else if (status === 'ON_PROCESS') {
    template = settings.msg_template_on_process ||
      `🚀 UPDATE STATUS // NAUUVALSTORE 🚀\n\nHalo kak {nama}!\nAkun Roblox Anda saat ini SEDANG DALAM PROSES PENGERJAAN (ON PROCESS) oleh tim joki kami. ⚡\n\n⚠️ PERINGATAN PENTING:\n• Mohon untuk TIDAK LOGIN ke dalam akun Roblox Anda selama proses joki berlangsung agar pengerjaan tidak terputus/ter-kick.\n\nKami akan segera menginfokan begitu pengerjaan joki telah selesai 100%. Terima kasih atas kesabarannya! 🔥`;
  } else if (status === 'COMPLETED') {
    template = settings.msg_template_completed ||
      `🎉 JOKI SELESAI 100% // NAUUVALSTORE 🎉\n\nAlhamdulillah, pengerjaan joki {layanan} Anda telah SELESAI DENGAN AMAN! 🏆\n\n🔒 Langkah Selanjutnya:\n1. Silakan login dan cek item/progress di akun Anda.\n2. Sangat disarankan untuk segera ganti password demi keamanan akun Anda.\n\n⭐⭐⭐⭐⭐ Puas dengan layanan kilat kami? Mohon luangkan waktu 10 detik untuk beri ulasan di web kami ya kak: https://nauuvalstore.com/#bukti-transaksi\n\nTerima kasih banyak sudah order di NauuvalStore! 🔥`;
  } else {
    template = `Halo kak {nama}, status pesanan Anda untuk {layanan} saat ini: ${status}.`;
  }

  const nominalDisplay = lead.price_formatted || formatRupiah(lead.price);

  return template
    .replace(/{nama}/g, lead.customer_name)
    .replace(/{layanan}/g, lead.service_name)
    .replace(/{nominal}/g, nominalDisplay)
    .replace(/{username}/g, lead.roblox_username || '-')
    .replace(/{order_id}/g, lead.id);
}

export function buildWhatsAppNotificationUrl(lead: LeadOrder, messageText: string): string {
  const cleanPhone = formatCleanInternationalPhone(lead.wa_number);
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(messageText)}`;
}

export function buildPaymentInvoiceMessage(
  lead: LeadOrder,
  settings?: StoreSettings
): string {
  const nominalDisplay = lead.price_formatted || formatRupiah(lead.price);
  const country = lead.country_code || detectCountryFromPhone(lead.wa_number);
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://nauuvalstore.com';

  if (country === 'MY' || country === 'SG') {
    return `📦 TAGIHAN PESANAN JOKI // NAUUVALSTORE (MALAYSIA & SINGAPORE) 🇲🇾 🇸🇬

Halo kak ${lead.customer_name}!
Terima kasih sudah memesan joki di NauuvalStore. Berikut detail tagihan pesanan Anda:

🎮 Layanan: ${lead.service_name}
💰 Total: ${nominalDisplay}
⚡ Status: Menunggu Pembayaran

💳 *CARA PEMBAYARAN VIA CROSS-BORDER QRIS:*
Silakan scan QRIS GoPay Merchant (a.n M. NAUVAL PIQHAN VIYANA, GAMING) di link berikut:
👉 ${origin}/qris-gopay.jpg

Dapat discan langsung via:
• DuitNow / Touch 'n Go eWallet (Malaysia 🇲🇾)
• NETS / PayNow (Singapore 🇸🇬)
• PromptPay (Thailand 🇹🇭)

Setelah transfer berhasil, mohon kirimkan foto / screenshot struk pembayaran ke chat ini ya kak! Setelah diverifikasi, akun akan langsung kami masukkan ke antrean pengerjaan. Terima kasih banyak! 🙏`;
  }

  return `📦 TAGIHAN PESANAN JOKI // NAUUVALSTORE 🇮🇩

Halo kak ${lead.customer_name}!
Terima kasih sudah memesan joki di NauuvalStore. Berikut detail rincian tagihan pesanan Anda:

🎮 Layanan: ${lead.service_name}
💰 Total: ${nominalDisplay}
⚡ Status: Menunggu Pembayaran

💳 *CARA PEMBAYARAN VIA QRIS (Semua Bank & E-Wallet):*
Silakan scan QR DANA Bisnis (a.n Nauval Store) di link berikut:
👉 ${origin}/qris-dana.jpg

Dapat discan via:
• m-Banking: BCA, Mandiri (Livin), BRI (BRImo), BNI, BSI, CIMB
• E-Wallet: DANA, GoPay, OVO, ShopeePay, LinkAja

Setelah transfer, mohon kirimkan foto / screenshot struk bukti pembayaran ke chat ini ya kak agar akun langsung kami proses ke antrean! Terima kasih! 🙏`;
}

// Realtime subscription handler
export function subscribeToProducts(onUpdate: (products: Product[]) => void): () => void {
  const supabase = getSupabaseClient();
  let supabaseUnsubscribe: (() => void) | null = null;

  if (supabase && isSupabaseConfigured()) {
    const channelName = `realtime_products_feed_${Math.random().toString(36).slice(2, 9)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'products' },
        async () => {
          const fresh = await getProducts();
          onUpdate(fresh);
        }
      )
      .subscribe();

    supabaseUnsubscribe = () => {
      supabase.removeChannel(channel);
    };
  }

  // Local sync across tabs and same tab (memberi respons 0ms saat checkout / edit stok)
  const handleCustomEvent = (e: Event) => {
    const customEvent = e as CustomEvent;
    if (customEvent.detail?.type === 'products') {
      onUpdate(customEvent.detail.data);
    }
  };

  const handleStorageEvent = (e: StorageEvent) => {
    if (e.key === LOCAL_PRODUCTS_KEY && e.newValue) {
      try {
        onUpdate(JSON.parse(e.newValue));
      } catch (err) {
        console.error(err);
      }
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener(LOCAL_EVENT_NAME, handleCustomEvent);
    window.addEventListener('storage', handleStorageEvent);
  }

  return () => {
    if (supabaseUnsubscribe) supabaseUnsubscribe();
    if (typeof window !== 'undefined') {
      window.removeEventListener(LOCAL_EVENT_NAME, handleCustomEvent);
      window.removeEventListener('storage', handleStorageEvent);
    }
  };
}

// Realtime subscription handler untuk pengaturan toko (link grup, saluran, WA, pengumuman)
export function subscribeToStoreSettings(onUpdate: (settings: StoreSettings) => void): () => void {
  const supabase = getSupabaseClient();
  let supabaseUnsubscribe: (() => void) | null = null;

  if (supabase && isSupabaseConfigured()) {
    const channelName = `realtime_settings_feed_${Math.random().toString(36).slice(2, 9)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'store_settings' },
        async () => {
          const fresh = await getStoreSettings();
          onUpdate(fresh);
        }
      )
      .subscribe();

    supabaseUnsubscribe = () => {
      supabase.removeChannel(channel);
    };
  }

  const handleCustomEvent = (e: Event) => {
    const customEvent = e as CustomEvent;
    if (customEvent.detail?.type === 'settings' && customEvent.detail?.data) {
      onUpdate(customEvent.detail.data as StoreSettings);
    }
  };

  const handleStorageEvent = (e: StorageEvent) => {
    if (e.key === LOCAL_SETTINGS_KEY && e.newValue) {
      try {
        onUpdate(JSON.parse(e.newValue) as StoreSettings);
      } catch (err) {
        console.error(err);
      }
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener(LOCAL_EVENT_NAME, handleCustomEvent);
    window.addEventListener('storage', handleStorageEvent);
  }

  return () => {
    if (supabaseUnsubscribe) supabaseUnsubscribe();
    if (typeof window !== 'undefined') {
      window.removeEventListener(LOCAL_EVENT_NAME, handleCustomEvent);
      window.removeEventListener('storage', handleStorageEvent);
    }
  };
}

// WhatsApp Link Generator with Pre-filled message (Clean, Professional, No Emoji Clutter)
export function buildWhatsAppOrderUrl(
  waNumber: string,
  product: Product,
  details?: {
    quantity?: number;
    username?: string;
    notes?: string;
    paymentRegion?: string;
    convertedPriceText?: string;
  }
): string {
  const cleanPhone = waNumber.replace(/[^0-9]/g, '');
  const qty = details?.quantity && details.quantity > 0 ? details.quantity : 1;
  const totalPrice = product.price * qty;
  const finalSinglePrice = formatRupiah(product.price);
  const discountText = product.is_discount && product.original_price
    ? ` (Diskon Promo dari ${formatRupiah(product.original_price)})`
    : '';

  const totalDisplay = details?.convertedPriceText
    ? `${formatRupiah(totalPrice)} (${details.convertedPriceText})`
    : formatRupiah(totalPrice);

  const regionLine = details?.paymentRegion
    ? [`- Metode / Asal Bayar: ${details.paymentRegion}`]
    : [];

  const message = [
    `Halo Admin Nauuvalstore, saya ingin order:`,
    ``,
    `*Detail Pesanan:*`,
    `- Layanan / Produk: ${product.name}`,
    `- Kategori: ${product.category}`,
    `- Harga Satuan: ${finalSinglePrice}${discountText}`,
    `- Jumlah Pembelian: ${qty}x`,
    `- Total Pembayaran: ${totalDisplay}`,
    ...regionLine,
    ``,
    `Apakah pesanan ini bisa diproses sekarang? Mohon info instruksi pembayaran / kode QR. Terima kasih.`,
  ].join('\n');

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

// Generic WA Consultation URL
export function buildWhatsAppConsultUrl(waNumber: string, context?: string): string {
  const cleanPhone = waNumber.replace(/[^0-9]/g, '');
  const message = context
    ? `Halo Admin Nauuvalstore, saya ingin konsultasi mengenai: ${context}`
    : `Halo Admin Nauuvalstore, saya mau tanya-tanya seputar layanan Joki Fisch / Blox Fruit & kebutuhan akun.`;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

// Multi-item Cart WhatsApp Checkout Link Generator
export function buildWhatsAppCartOrderUrl(
  waNumber: string,
  items: CartItem[],
  orderId?: string,
  options?: {
    paymentRegion?: string;
    convertedTotalText?: string;
  }
): string {
  const cleanPhone = waNumber.replace(/[^0-9]/g, '');
  const totalPrice = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const itemsListText = items
    .map((item, index) => {
      const subtotal = item.product.price * item.quantity;
      return `${index + 1}. *${item.product.name}*\n   • Kategori: ${item.product.category}\n   • Jumlah: ${item.quantity}x @ ${formatRupiah(item.product.price)}\n   • Subtotal: ${formatRupiah(subtotal)}`;
    })
    .join('\n\n');

  const totalDisplay = options?.convertedTotalText
    ? `${formatRupiah(totalPrice)} (${options.convertedTotalText})`
    : formatRupiah(totalPrice);

  const regionBlock = options?.paymentRegion
    ? [``, `🌐 *ASAL NEGARA & PEMBAYARAN:* ${options.paymentRegion}`]
    : [];

  const message = [
    `Halo Admin Nauuvalstore, saya ingin checkout pesanan dari Keranjang Belanja:`,
    ...(orderId ? [``, `🔖 *KODE PESANAN:* #${orderId}`] : []),
    ...regionBlock,
    ``,
    `📋 *DAFTAR ITEM PESANAN:*`,
    itemsListText,
    ``,
    `💰 *TOTAL PEMBAYARAN: ${totalDisplay}*`,
    ``,
    `Mohon info ketersediaan antrean dan instruksi pembayaran via QRIS / Cross-Border QR (DuitNow/NETS/PromptPay). Terima kasih!`,
  ].join('\n');

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}
