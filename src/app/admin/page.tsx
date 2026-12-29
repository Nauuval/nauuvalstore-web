'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  Shield,
  Plus,
  Edit2,
  Trash2,
  Save,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle,
  Eye,
  Settings,
  Package,
  Layers,
  Database,
  Lock,
  LogOut,
  Zap,
  ArrowLeft,
  Users,
  Calendar,
  BarChart3,
  TrendingUp,
  Award,
  Star,
  Check,
  Upload,
  Loader2,
  X,
  Image as ImageIcon,
  Activity,
  ArrowUpRight,
  Sparkles,
  Clock,
  Flame,
  ChevronRight,
  Menu,
  SlidersHorizontal,
  ExternalLink,
  MessageSquare,
  BellRing,
  Link2,
  ShieldAlert,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Product, ProductCategory, StoreSettings, VisitorAnalytics, TransactionProof } from '@/types';
import { compressImageFile } from '@/lib/image-utils';
import {
  getProducts,
  getStoreSettings,
  updateProductStock,
  saveProduct,
  deleteProduct,
  saveStoreSettings,
  getTransactionProofs,
  saveTransactionProof,
  deleteTransactionProof,
  subscribeToProducts,
  normalizeExternalUrl,
  isPromoProduct,
  isActivePromoProduct,
  formatRupiah,
  formatReviewDate,
} from '@/lib/store-service';
import { getVisitorAnalytics } from '@/lib/analytics-service';
import { isSupabaseConfigured } from '@/lib/supabase';
import { INITIAL_PRODUCTS, INITIAL_SETTINGS, INITIAL_TRANSACTIONS } from '@/lib/mock-data';
import TestimonialCardGenerator from '@/components/admin/TestimonialCardGenerator';

const CATEGORIES: ProductCategory[] = [
  'JOKI FISCH',
  'JOKI BLOX FRUIT',
  'KEBUTUHAN FISCH',
  'KEBUTUHAN BLOX FRUIT',
];

export default function AdminPage() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>('');
  const [authError, setAuthError] = useState<string>('');

  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(INITIAL_SETTINGS);
  const [transactions, setTransactions] = useState<TransactionProof[]>(INITIAL_TRANSACTIONS);
  const [analytics, setAnalytics] = useState<VisitorAnalytics>({
    today: 0,
    thisWeek: 0,
    thisMonth: 0,
    total: 0,
    dailyHistory: [],
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'analytics' | 'testimonials' | 'transactions' | 'stock' | 'products' | 'settings'>('analytics');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [chartTimeframe, setChartTimeframe] = useState<'7d' | '14d' | '30d'>('14d');

  // Testimonial Card Generator Modal State
  const [isTestiGenOpen, setIsTestiGenOpen] = useState(false);
  const [testiGenData, setTestiGenData] = useState<{
    buyer_name?: string;
    service_name?: string;
    amount?: number;
  }>({});

  // Filter & Search states
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | 'PROMO' | ProductCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Product Form Modal state
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);

  // Transaction Proof Form Modal state
  const [isTrxModalOpen, setIsTrxModalOpen] = useState(false);
  const [editingTrx, setEditingTrx] = useState<Partial<TransactionProof> | null>(null);
  const [isProcessingTrxImage, setIsProcessingTrxImage] = useState(false);
  const [trxImageError, setTrxImageError] = useState<string | null>(null);
  const trxFileInputRef = useRef<HTMLInputElement>(null);

  // Stock edit state
  const [stockInputs, setStockInputs] = useState<Record<string, number>>({});
  const [savingStockId, setSavingStockId] = useState<string | null>(null);
  const savingStockIdRef = useRef<string | null>(null);
  savingStockIdRef.current = savingStockId;
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Schema Modal
  const [isSchemaModalOpen, setIsSchemaModalOpen] = useState(false);

  // Modern Chart Hover State
  const [hoveredChartPoint, setHoveredChartPoint] = useState<{
    date: string;
    count: number;
    x: number;
    y: number;
  } | null>(null);

  // Check auth session & immediately load latest settings for PIN accuracy
  useEffect(() => {
    setPinInput('');
    setAuthError('');
    const session = sessionStorage.getItem('nauuval_admin_auth');
    if (session === 'true') {
      setIsAuthenticated(true);
    }
    // Always load settings immediately on mount so custom admin PIN is up to date
    getStoreSettings().then((storeConfig) => {
      if (storeConfig) setSettings(storeConfig);
    });
  }, []);

  // Load data & analytics
  const loadData = async () => {
    setLoading(true);
    try {
      const [prodList, storeConfig, analyticsData, proofList] = await Promise.all([
        getProducts(),
        getStoreSettings(),
        getVisitorAnalytics(),
        getTransactionProofs(),
      ]);
      setProducts(prodList || []);
      if (storeConfig) setSettings(storeConfig);
      if (analyticsData) setAnalytics(analyticsData);
      if (proofList) setTransactions(proofList);

      // Initialize stock inputs
      const initialStockMap: Record<string, number> = {};
      (prodList || []).forEach((p) => {
        initialStockMap[p.id] = p.stock;
      });
      setStockInputs(initialStockMap);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    loadData();

    // Realtime sync stok & katalog (termasuk saat ada pembeli checkout dari web)
    const unsubscribe = subscribeToProducts((updatedProducts) => {
      if (!updatedProducts) return;
      setProducts(updatedProducts);
      setStockInputs((prev) => {
        const next = { ...prev };
        updatedProducts.forEach((p) => {
          if (savingStockIdRef.current !== p.id) {
            next[p.id] = p.stock;
          }
        });
        return next;
      });
    });

    return () => {
      unsubscribe();
    };
  }, [isAuthenticated]);

  const showNotify = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3000);
  };

  // Handle Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const freshSettings = await getStoreSettings();
      const activeSettings = freshSettings || settings;
      const correctPin = (activeSettings.admin_pin || 'singularity2026').trim();

      if (pinInput.trim() === correctPin) {
        sessionStorage.setItem('nauuval_admin_auth', 'true');
        setPinInput('');
        setIsAuthenticated(true);
        setAuthError('');
      } else {
        setAuthError('PIN Admin salah. Silakan coba lagi.');
      }
    } catch {
      const fallbackPin = (settings.admin_pin || 'singularity2026').trim();
      if (pinInput.trim() === fallbackPin) {
        sessionStorage.setItem('nauuval_admin_auth', 'true');
        setPinInput('');
        setIsAuthenticated(true);
        setAuthError('');
      } else {
        setAuthError('PIN Admin salah. Silakan coba lagi.');
      }
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('nauuval_admin_auth');
    setPinInput('');
    setAuthError('');
    setIsAuthenticated(false);
  };

  // Quick Stock Adjustment
  const handleStockChange = (id: string, delta: number) => {
    const current = stockInputs[id] ?? 0;
    const nextVal = Math.max(0, current + delta);
    setStockInputs((prev) => ({ ...prev, [id]: nextVal }));
  };

  const handleSaveStock = async (id: string) => {
    const newStock = Math.max(0, Math.floor(stockInputs[id] ?? 0));
    const currentProduct = products.find((p) => p.id === id);
    const willExpirePromo = Boolean(
      currentProduct && newStock <= 0 && isPromoProduct(currentProduct)
    );
    const willReactivate = Boolean(
      currentProduct && newStock > 0 && !currentProduct.is_active
    );

    setSavingStockId(id);
    try {
      const ok = await updateProductStock(id, newStock);
      if (ok) {
        setProducts((prev) =>
          prev.map((p) => {
            if (p.id !== id) return p;
            if (willExpirePromo) {
              return {
                ...p,
                stock: 0,
                is_discount: false,
                original_price: null,
              };
            }
            if (willReactivate) {
              return { ...p, stock: newStock, is_active: true };
            }
            return { ...p, stock: newStock };
          })
        );
        if (willExpirePromo) {
          showNotify(
            'success',
            'Stok habis — label Promo otomatis dihapus & produk dipindahkan ke urutan paling belakang.'
          );
        } else if (willReactivate) {
          showNotify(
            'success',
            'Stok diperbarui & produk otomatis ditampilkan kembali di halaman depan!'
          );
        } else {
          showNotify('success', 'Stok berhasil diperbarui secara realtime!');
        }
      } else {
        showNotify('error', 'Gagal update stok.');
      }
    } catch {
      showNotify('error', 'Terjadi kesalahan.');
    } finally {
      setSavingStockId(null);
    }
  };

  // Open Product Modal (New or Edit)
  const openProductModal = (product?: Product) => {
    if (product) {
      setEditingProduct({ ...product });
    } else {
      setEditingProduct({
        category: 'JOKI FISCH',
        is_discount: false,
        is_active: true,
        stock: 10,
        price: 25000,
        original_price: null,
        name: '',
      });
    }
    setIsProductModalOpen(true);
  };

  // Save Product (Create or Update)
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct?.name || !editingProduct?.category || !editingProduct?.price) {
      showNotify('error', 'Mohon lengkapi nama, kategori dan harga produk.');
      return;
    }

    try {
      const wantsPromo = Boolean(
        editingProduct.is_discount ||
          (editingProduct.original_price &&
            Number(editingProduct.original_price) > Number(editingProduct.price))
      );
      const stockVal = Math.max(0, Number(editingProduct.stock || 0));
      const willExpirePromo = stockVal <= 0 && wantsPromo;

      const prodToSave = {
        ...editingProduct,
        id: editingProduct.id || `custom-${Date.now()}`,
        name: editingProduct.name.trim(),
        price: Number(editingProduct.price),
        original_price: editingProduct.original_price ? Number(editingProduct.original_price) : null,
        stock: stockVal,
        is_discount: Boolean(editingProduct.is_discount),
        is_active: editingProduct.is_active !== false,
      } as Product;

      const saved = await saveProduct(prodToSave);
      if (saved) {
        setProducts((prev) => {
          const idx = prev.findIndex((p) => p.id === saved.id);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = saved;
            return next;
          }
          return [saved, ...prev];
        });
        setStockInputs((prev) => ({ ...prev, [saved.id]: saved.stock }));
        setIsProductModalOpen(false);
        setEditingProduct(null);
        showNotify(
          'success',
          willExpirePromo
            ? 'Produk disimpan — karena stok 0, label Promo otomatis dihapus & ditempatkan di urutan paling belakang.'
            : 'Produk berhasil disimpan!'
        );
      } else {
        showNotify('error', 'Gagal menyimpan produk.');
      }
    } catch {
      showNotify('error', 'Terjadi kesalahan sistem.');
    }
  };

  // Delete Product
  const handleDeleteProduct = async (id: string) => {
    if (confirm('Hapus produk ini dari katalog?')) {
      const ok = await deleteProduct(id);
      if (ok) {
        setProducts((prev) => prev.filter((p) => p.id !== id));
        showNotify('success', 'Produk berhasil dihapus.');
      } else {
        showNotify('error', 'Gagal menghapus produk.');
      }
    }
  };

  // Open Transaction Modal
  const openTrxModal = (trx?: TransactionProof) => {
    setTrxImageError(null);
    if (trx) {
      setEditingTrx({ ...trx });
    } else {
      setEditingTrx({
        buyer_name: '',
        service_name: '',
        category: 'JOKI FISCH',
        amount: 50000,
        date: 'Hari ini',
        rating: 5,
        image_url: '',
        notes: '',
        created_at: new Date().toISOString(),
      });
    }
    setIsTrxModalOpen(true);
  };

  // Handle Image Upload for Transaction Proof
  const handleTrxImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingTrxImage(true);
    setTrxImageError(null);

    try {
      const compressedDataUrl = await compressImageFile(file, 1000, 0.8);

      setEditingTrx((prev) => ({
        ...prev,
        image_url: compressedDataUrl,
      }));
    } catch (err: any) {
      console.error('Image compression failed:', err);
      setTrxImageError(err?.message || 'Gagal memproses gambar. Gunakan file JPG/PNG berukuran wajar.');
    } finally {
      setIsProcessingTrxImage(false);
      if (trxFileInputRef.current) {
        trxFileInputRef.current.value = '';
      }
    }
  };

  // Save Transaction Proof
  const handleSaveTrx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTrx?.buyer_name || !editingTrx?.service_name) {
      showNotify('error', 'Mohon lengkapi nama pembeli dan layanan pesanan.');
      return;
    }

    try {
      const trxToSave: TransactionProof = {
        id: editingTrx.id || `trx_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        buyer_name: editingTrx.buyer_name.trim(),
        service_name: editingTrx.service_name.trim(),
        category: (editingTrx.category || 'JOKI FISCH') as ProductCategory,
        amount: Number(editingTrx.amount) || 50000,
        date: editingTrx.date || 'Hari ini',
        rating: Number(editingTrx.rating) || 5,
        image_url: editingTrx.image_url || '',
        notes: editingTrx.notes?.trim() || undefined,
        created_at: editingTrx.created_at || new Date().toISOString(),
      };

      const ok = await saveTransactionProof(trxToSave);
      if (ok) {
        setTransactions((prev) => {
          const idx = prev.findIndex((t) => t.id === trxToSave.id);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = trxToSave;
            return next;
          }
          return [trxToSave, ...prev];
        });
        setIsTrxModalOpen(false);
        setEditingTrx(null);
        showNotify('success', 'Bukti transaksi berhasil disimpan!');
      } else {
        showNotify('error', 'Gagal menyimpan bukti.');
      }
    } catch {
      showNotify('error', 'Terjadi kesalahan sistem.');
    }
  };

  // Delete Transaction Proof
  const handleDeleteTrx = async (id: string) => {
    if (confirm('Hapus bukti transaksi ini?')) {
      const ok = await deleteTransactionProof(id);
      if (ok) {
        setTransactions((prev) => prev.filter((t) => t.id !== id));
        showNotify('success', 'Bukti transaksi berhasil dihapus.');
      } else {
        showNotify('error', 'Gagal menghapus bukti.');
      }
    }
  };

  // Save Store Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSettings: StoreSettings = {
      ...settings,
      wa_number: (settings.wa_number || '').replace(/[^0-9]/g, '') || settings.wa_number,
      wa_channel_url: normalizeExternalUrl(settings.wa_channel_url),
      wa_group_url: normalizeExternalUrl(settings.wa_group_url),
      wa_blacklist_url: normalizeExternalUrl(settings.wa_blacklist_url),
    };
    setSettings(cleanSettings);
    const ok = await saveStoreSettings(cleanSettings);
    if (ok) {
      showNotify('success', 'Pengaturan toko, link saluran, grup & blacklist berhasil disimpan!');
    } else {
      showNotify('error', 'Gagal menyimpan ke database cloud Supabase (tersimpan lokal saja).');
    }
  };

  // --- TESTIMONIAL HANDLER ---
  const handleSaveTestiToWeb = async (proof: {
    buyer_name: string;
    service_name: string;
    image_url: string;
    amount: number;
    rating: number;
  }) => {
    const saved = await saveTransactionProof({
      buyer_name: proof.buyer_name,
      service_name: proof.service_name,
      image_url: proof.image_url,
      amount: proof.amount,
      rating: proof.rating,
      category: 'JOKI FISCH',
      date: 'Hari ini',
    });

    if (saved) {
      setTransactions((prev) => [saved, ...prev]);
      showNotify('success', 'Testimoni berhasil dipublikasikan ke halaman web!');
      return true;
    }
    return false;
  };

  // Filtered list for products (stok habis otomatis diletakkan di urutan paling belakang)
  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        if (selectedCategory === 'PROMO') {
          if (!isActivePromoProduct(p)) return false;
        } else if (selectedCategory !== 'ALL' && p.category !== selectedCategory) {
          return false;
        }

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            p.name.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const aOut = a.stock <= 0;
        const bOut = b.stock <= 0;
        if (aOut !== bOut) return aOut ? 1 : -1;
        return (a.sort_order ?? 0) - (b.sort_order ?? 0);
      });
  }, [products, selectedCategory, searchQuery]);

  // Product counts by category
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: products.length,
      PROMO: products.filter((p) => isActivePromoProduct(p)).length,
    };
    CATEGORIES.forEach((cat) => {
      counts[cat] = products.filter((p) => p.category === cat).length;
    });
    return counts;
  }, [products]);

  // Refined Chart Metrics (Findexa Reference 2 Style)
  const chartMetrics = useMemo(() => {
    const history = analytics.dailyHistory || [];
    const days = chartTimeframe === '7d' ? 7 : chartTimeframe === '14d' ? 14 : 30;

    let rawData: { date: string; count: number }[] = [];
    if (history.length >= days) {
      rawData = history.slice(-days);
    } else if (history.length > 0) {
      rawData = history;
    }

    const periodTotal = rawData.reduce((sum, item) => sum + item.count, 0);
    const periodAvg = Math.round(periodTotal / Math.max(1, rawData.length));

    const yesterdayCount =
      history.length >= 2 ? history[history.length - 2].count : 0;

    // Hitung tren periode saat ini dibanding periode sebelumnya
    const prevWindow =
      history.length >= days * 2
        ? history.slice(-days * 2, -days)
        : rawData.slice(0, Math.floor(rawData.length / 2));
    const currWindow =
      history.length >= days * 2
        ? rawData
        : rawData.slice(Math.floor(rawData.length / 2));

    const prevSum = prevWindow.reduce((sum, item) => sum + item.count, 0);
    const currSum = currWindow.reduce((sum, item) => sum + item.count, 0);
    const periodTrendPct =
      prevSum > 0 ? Math.round(((currSum - prevSum) / prevSum) * 1000) / 10 : null;

    const padL = 30;
    const padR = 25;
    const padT = 30;
    const padB = 30;
    const width = 680;
    const height = 220;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const maxCount = Math.max(...rawData.map((d) => d.count), 15);

    const points = rawData.map((d, i) => {
      const x = padL + (i / Math.max(1, rawData.length - 1)) * plotW;
      const y = padT + plotH - (d.count / maxCount) * plotH;
      return { x, y, date: d.date, count: d.count };
    });

    const generateSpline = (pts: { x: number; y: number }[]) => {
      if (pts.length < 2) return '';
      let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const cpx = (p0.x + p1.x) / 2;
        d += ` C ${cpx.toFixed(1)} ${p0.y.toFixed(1)}, ${cpx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
      }
      return d;
    };

    const mainLine = generateSpline(points);
    const mainArea =
      points.length > 0
        ? `${mainLine} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
        : '';

    const peakPoint =
      points.length > 0
        ? points.reduce((max, p) => (p.count >= max.count ? p : max), points[0])
        : null;

    return {
      width,
      height,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      maxCount,
      points,
      mainLine,
      mainArea,
      peakPoint,
      days,
      periodTotal,
      periodAvg,
      yesterdayCount,
      periodTrendPct,
    };
  }, [analytics, chartTimeframe]);

  const formatDateLabel = (dateStr: string) => {
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const day = parseInt(parts[2], 10);
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        const m = monthNames[parseInt(parts[1], 10) - 1] || parts[1];
        return `${day} ${m}`;
      }
    } catch {
      // fallback
    }
    return dateStr;
  };

  const promoProductsCount = useMemo(() => {
    return products.filter((p) => isActivePromoProduct(p)).length;
  }, [products]);

  const averageRating = useMemo(() => {
    if (!transactions || transactions.length === 0) return 0;
    const sum = transactions.reduce((acc, t) => acc + (t.rating || 5), 0);
    return parseFloat((sum / transactions.length).toFixed(1));
  }, [transactions]);

  // Render Login Screen if not authenticated
  if (!isAuthenticated) {
    return (
      <main className="min-h-screen bg-[#1c1c21] text-white flex items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute inset-0 bg-topo-grid opacity-15 pointer-events-none" />
        <div className="relative w-full max-w-sm rounded-2xl bg-[#232428] border border-[#2e3036] p-7 sm:p-8 shadow-2xl">
          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-xl bg-[#1c1c1f] border border-[#2e3036] flex items-center justify-center mx-auto mb-3">
              <Lock className="w-5 h-5 text-[#60a5fa]" />
            </div>
            <h1 className="text-xl font-black text-white uppercase font-mono tracking-tight">
              Nauuvalstore Admin
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              Masukkan PIN untuk mengelola stok, promo &amp; analisa pengunjung
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4" autoComplete="off">
            <div>
              <label className="block text-xs font-bold text-zinc-400 mb-1.5 uppercase tracking-wider">
                PIN Akses Admin:
              </label>
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Masukkan PIN Admin..."
                className="w-full px-4 py-3 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white text-sm focus:outline-none focus:border-[#3058ae] font-mono tracking-widest text-center"
                autoFocus
              />
            </div>

            {authError && (
              <p className="text-xs text-rose-400 font-semibold text-center bg-rose-950/40 py-2 rounded-xl border border-rose-900/60">
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-3 px-4 rounded-xl bg-[#3058ae] text-white hover:bg-[#2563eb] font-black text-xs shadow-md transition-all uppercase tracking-wider"
            >
              Masuk Panel Kontrol
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#2e3036] text-center">
            <Link
              href="/"
              className="text-xs text-zinc-400 hover:text-white transition-colors inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Website Utama</span>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // Navigation Items Config
  const navItems = [
    {
      id: 'analytics',
      label: 'Ringkasan & Trafik',
      shortLabel: 'Trafik',
      icon: BarChart3,
      badge: `${analytics.today} hari ini`,
    },
    {
      id: 'testimonials',
      label: 'Editor Testimoni & Saluran',
      shortLabel: 'Testimoni',
      icon: Sparkles,
      badge: 'HD 1080p',
      highlight: true,
    },
    {
      id: 'transactions',
      label: 'Bukti & Testimoni Web',
      shortLabel: 'Bukti Web',
      icon: Award,
      badge: `${transactions.length}`,
    },
    {
      id: 'stock',
      label: 'Manajemen Stok',
      shortLabel: 'Stok',
      icon: Layers,
      badge: `${products.length} ready`,
    },
    {
      id: 'products',
      label: 'Katalog Produk',
      shortLabel: 'Katalog',
      icon: Package,
      badge: `${promoProductsCount} promo`,
    },
    {
      id: 'settings',
      label: 'Pengaturan Toko',
      shortLabel: 'Pengaturan',
      icon: Settings,
      badge: null,
    },
  ];

  return (
    <div className="min-h-screen bg-[#1c1c21] text-zinc-100 flex flex-col lg:flex-row antialiased">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2.5 text-xs font-bold transition-all ${
            notification.type === 'success'
              ? 'bg-[#232428] border border-[#3058ae] text-white'
              : 'bg-[#150a0a] border border-rose-500 text-rose-300'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#60a5fa]" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* ============================================================== */}
      {/* 1. DESKTOP SIDEBAR (Findexa Inspired, Deep Graphite & Mint)   */}
      {/* ============================================================== */}
      <aside className="hidden lg:flex w-64 fixed top-0 left-0 bottom-0 z-40 bg-[#18181c] border-r border-[#2e3036] flex-col justify-between p-4 select-none">
        <div>
          {/* Brand Header */}
          <div className="flex items-center gap-3 px-2 py-3 mb-6 border-b border-[#2e3036]">
            <div className="w-9 h-9 rounded-xl bg-[#1c1c1f] border border-[#2e3036] flex items-center justify-center text-[#60a5fa] font-black font-mono shadow-sm">
              NS
            </div>
            <div>
              <h2 className="font-black text-sm text-white tracking-wider font-mono uppercase leading-tight">
                NauuvalStore
              </h2>
              <span className="text-[10px] text-zinc-500 font-mono tracking-widest block uppercase">
                ADMIN CONSOLE
              </span>
            </div>
          </div>

          {/* Nav Items */}
          <div className="space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 px-3 block mb-2 font-bold">
              Menu Utama
            </span>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as any)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all group ${
                    isActive
                      ? 'bg-[#3058ae] text-white shadow-md shadow-[#3058ae]/20 font-black'
                      : 'text-zinc-400 hover:text-white hover:bg-[#0e1611]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-zinc-400 group-hover:text-[#60a5fa]'}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
                        isActive
                          ? 'bg-[#1c1c1f] text-[#60a5fa]'
                          : 'bg-[#1c1c1f] text-zinc-400 border border-[#2e3036]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sidebar Footer */}
        <div className="pt-4 border-t border-[#2e3036] space-y-2">
          {/* Database status */}
          <button
            onClick={() => setIsSchemaModalOpen(true)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#1c1c21] border border-[#2e3036] hover:border-zinc-700 text-zinc-400 hover:text-white text-[11px] transition-colors"
          >
            <div className="flex items-center gap-2">
              <Database className="w-3.5 h-3.5 text-[#60a5fa]" />
              <span>{isSupabaseConfigured() ? 'Supabase Sync' : 'Database Offline'}</span>
            </div>
            <span className={`w-2 h-2 rounded-full ${isSupabaseConfigured() ? 'bg-[#3058ae]' : 'bg-zinc-600'}`} />
          </button>

          {/* Quick link to main site */}
          <Link
            href="/"
            target="_blank"
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#1c1c21] border border-[#2e3036] hover:border-zinc-700 text-zinc-400 hover:text-white text-[11px] transition-colors"
          >
            <div className="flex items-center gap-2">
              <Eye className="w-3.5 h-3.5" />
              <span>Buka Toko Live</span>
            </div>
            <ExternalLink className="w-3 h-3 text-zinc-500" />
          </Link>

          {/* Logout button */}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-rose-950/40 text-zinc-400 hover:text-rose-300 text-xs font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Panel</span>
          </button>
        </div>
      </aside>

      {/* ============================================================== */}
      {/* 2. MOBILE TOP BAR & DRAWER                                    */}
      {/* ============================================================== */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#18181c]/95 backdrop-blur-xl border-b border-[#2e3036] px-4 h-15 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setIsMobileSidebarOpen(true)}
            className="p-2 rounded-lg bg-[#232428] border border-[#2e3036] text-zinc-300 hover:text-white"
            aria-label="Menu Sidebar"
          >
            <Menu className="w-4 h-4" />
          </button>
          <span className="font-mono font-black text-sm uppercase text-white tracking-wider">
            NauuvalStore Admin
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            className="p-2 rounded-lg bg-[#232428] border border-[#2e3036] text-zinc-300 hover:text-white"
            title="Perbarui Data"
          >
            <RefreshCw className="w-4 h-4 text-[#60a5fa]" />
          </button>
          <Link
            href="/"
            className="p-2 rounded-lg bg-[#232428] border border-[#2e3036] text-zinc-300 hover:text-white"
            title="Buka Toko"
          >
            <Eye className="w-4 h-4" />
          </Link>
        </div>
      </header>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {isMobileSidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileSidebarOpen(false)}
              className="lg:hidden fixed inset-0 z-50 bg-black/80 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 350 }}
              className="lg:hidden fixed top-0 left-0 bottom-0 z-50 w-72 bg-[#18181c] border-r border-[#2e3036] p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#2e3036]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#1c1c1f] border border-[#2e3036] flex items-center justify-center text-[#60a5fa] font-mono font-bold text-xs">
                      NS
                    </div>
                    <span className="font-mono font-black text-sm text-white uppercase">
                      Admin Console
                    </span>
                  </div>
                  <button
                    onClick={() => setIsMobileSidebarOpen(false)}
                    className="p-1 rounded-lg text-zinc-400 hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setActiveTab(item.id as any);
                          setIsMobileSidebarOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                          isActive
                            ? 'bg-[#3058ae] text-white font-black'
                            : 'text-zinc-400 hover:text-white hover:bg-[#0e1611]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Icon className="w-4 h-4" />
                          <span>{item.label}</span>
                        </div>
                        {item.badge && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-zinc-300">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-[#2e3036] space-y-2">
                <Link
                  href="/"
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-zinc-300 text-xs"
                >
                  <span>Lihat Toko Publik</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-rose-400 hover:bg-rose-950/30 text-xs font-semibold"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Keluar</span>
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ============================================================== */}
      {/* 3. MAIN CONTENT AREA (lg:pl-64)                                */}
      {/* ============================================================== */}
      <main className="flex-1 lg:pl-64 min-h-screen bg-[#1c1c21] flex flex-col">
        {/* Desktop Top Header Bar */}
        <header className="hidden lg:flex sticky top-0 z-30 bg-[#18181c]/85 backdrop-blur-xl border-b border-[#2e3036] px-8 h-18 items-center justify-between">
          <div>
            <h1 className="text-base font-black text-white font-mono uppercase tracking-wider flex items-center gap-2">
              <span>Selamat Datang, Admin Nauuval</span>
              <span className="text-lg">👋</span>
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Pantau trafik pengunjung, stok layanan, dan transaksi secara realtime.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Live Clock / Status */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#232428] border border-[#2e3036] text-xs font-mono text-zinc-300">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#3058ae] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#3058ae]" />
              </span>
              <span>ONLINE 24/7</span>
            </div>

            <button
              onClick={loadData}
              className="px-3.5 py-2 rounded-xl bg-[#232428] border border-[#2e3036] hover:border-[#3058ae]/50 text-xs font-bold text-zinc-200 hover:text-white flex items-center gap-2 transition-all shadow-sm"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#60a5fa]" />
              <span>Perbarui</span>
            </button>
          </div>
        </header>

        {/* Dynamic Tab Body */}
        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-28 pb-safe lg:pb-12 space-y-6">
          {/* ============================================================== */}
          {/* TAB: EDITOR TESTIMONI & SALURAN WHATSAPP                       */}
          {/* ============================================================== */}
          {activeTab === 'testimonials' && (
            <div className="space-y-4">
              <div className="bg-[#232428] border border-[#2e3036] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-400 font-mono text-[10px] font-bold uppercase tracking-wider border border-amber-500/20">
                      Studio Saluran WA
                    </span>
                    <h2 className="text-base sm:text-lg font-black text-white uppercase font-mono tracking-wide">
                      Editor Testimoni &amp; Publikasi Saluran
                    </h2>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1">
                    Buat kartu testimoni resmi HD 1080x1350, salin format caption siap tayang, dan 1-klik publikasikan langsung ke Web &amp; Saluran WhatsApp Anda.
                  </p>
                </div>
                {settings.wa_channel_url && (
                  <a
                    href={settings.wa_channel_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/30 text-emerald-300 font-bold text-xs flex items-center gap-2 transition-all shrink-0 self-start sm:self-auto"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Buka Saluran WhatsApp Toko</span>
                  </a>
                )}
              </div>

              <TestimonialCardGenerator
                isInline={true}
                settings={settings}
                onSaveToWeb={handleSaveTestiToWeb}
              />
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 1: RINGKASAN & TRAFIK (Findexa Reference 2 Dark Dashboard) */}
          {/* ============================================================== */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              {/* TOP 4 METRIC CARDS */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {/* 1. Pengunjung Hari Ini */}
                <div className="bg-[#232428] border border-[#2e3036] hover:border-[#3058ae]/40 rounded-2xl p-4 sm:p-5 transition-all relative overflow-hidden group">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] sm:text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                      Pengunjung Hari Ini
                    </span>
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#3058ae]/10 border border-[#3058ae]/20 flex items-center justify-center text-[#60a5fa]">
                      <Activity className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                  </div>
                  <div className="flex items-baseline gap-1.5 mb-1.5">
                    <span className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
                      {analytics.today.toLocaleString('id-ID')}
                    </span>
                    <span className="text-[11px] text-zinc-500 font-mono">user</span>
                  </div>
                  <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-[#60a5fa]">
                    <Activity className="w-3 h-3" />
                    <span>Kemarin: {chartMetrics.yesterdayCount.toLocaleString('id-ID')}</span>
                    <span className="text-zinc-500 font-normal">user</span>
                  </div>
                </div>

                {/* 2. Layanan Ready */}
                <div className="bg-[#232428] border border-[#2e3036] hover:border-[#3058ae]/40 rounded-2xl p-4 sm:p-5 transition-all relative overflow-hidden group">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] sm:text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                      Layanan Ready
                    </span>
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                      <Package className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                  </div>
                  <div className="flex items-baseline gap-1.5 mb-1.5">
                    <span className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
                      {products.length}
                    </span>
                    <span className="text-[11px] text-zinc-500 font-mono">layanan</span>
                  </div>
                  <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-[#60a5fa]">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>100% Aktif</span>
                    <span className="text-zinc-500 font-normal">terpantau</span>
                  </div>
                </div>

                {/* 3. Promo Aktif */}
                <div className="bg-[#232428] border border-[#2e3036] hover:border-[#3058ae]/40 rounded-2xl p-4 sm:p-5 transition-all relative overflow-hidden group">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] sm:text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                      Promo Aktif
                    </span>
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                      <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                  </div>
                  <div className="flex items-baseline gap-1.5 mb-1.5">
                    <span className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
                      {promoProductsCount}
                    </span>
                    <span className="text-[11px] text-zinc-500 font-mono">diskon</span>
                  </div>
                  <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-amber-400">
                    <Flame className="w-3 h-3" />
                    <span>Flash Promo</span>
                    <span className="text-zinc-500 font-normal">terpasang</span>
                  </div>
                </div>

                {/* 4. Kepuasan & Ulasan */}
                <div className="bg-[#232428] border border-[#2e3036] hover:border-[#3058ae]/40 rounded-2xl p-4 sm:p-5 transition-all relative overflow-hidden group">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] sm:text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                      Kepuasan Pembeli
                    </span>
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center text-yellow-400">
                      <Star className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-yellow-400" />
                    </div>
                  </div>
                  <div className="flex items-baseline gap-1.5 mb-1.5">
                    <span className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
                      {averageRating.toFixed(1)}
                    </span>
                    <span className="text-[11px] text-zinc-500 font-mono">/5.0</span>
                  </div>
                  <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-[#60a5fa]">
                    <Shield className="w-3 h-3" />
                    <span>{transactions.length} Ulasan</span>
                    <span className="text-zinc-500 font-normal">terverifikasi</span>
                  </div>
                </div>
              </div>

              {/* MAIN OVERVIEW SECTION (Chart + Right Widgets) */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* LEFT 2 COLS: REFINED VISITOR TRAFFIC CHART */}
                <div className="lg:col-span-2 bg-[#232428] border border-[#2e3036] rounded-2xl p-5 sm:p-6 relative flex flex-col justify-between">
                  {/* Chart Header Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                          Monitoring Trafik Pengunjung
                        </span>
                        <span className="w-2 h-2 rounded-full bg-[#3058ae] animate-pulse" />
                      </div>
                      <div className="flex items-baseline gap-3 mt-1 flex-wrap">
                        <span className="text-2xl sm:text-3xl font-black text-white font-mono">
                          {chartMetrics.periodTotal.toLocaleString('id-ID')}
                        </span>
                        <span className="text-xs text-zinc-400 font-mono">
                          total {chartMetrics.days} hari
                        </span>
                        {chartMetrics.periodTrendPct !== null && (
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono ${
                              chartMetrics.periodTrendPct >= 0
                                ? 'bg-[#3058ae]/10 text-[#60a5fa]'
                                : 'bg-rose-500/10 text-rose-400'
                            }`}
                          >
                            <ArrowUpRight
                              className={`w-3 h-3 ${chartMetrics.periodTrendPct < 0 ? 'rotate-90' : ''}`}
                            />
                            {chartMetrics.periodTrendPct >= 0 ? '+' : ''}
                            {chartMetrics.periodTrendPct}% tren
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Timeframe Selector (Findexa inspired) */}
                    <div className="flex items-center gap-1 bg-[#1c1c21] border border-[#2e3036] p-1 rounded-xl self-start sm:self-auto">
                      {(['7d', '14d', '30d'] as const).map((t) => (
                        <button
                          key={t}
                          onClick={() => setChartTimeframe(t)}
                          className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all ${
                            chartTimeframe === t
                              ? 'bg-[#3058ae] text-white shadow-sm'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {t === '7d' ? '7 Hari' : t === '14d' ? '14 Hari' : '30 Hari'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* SVG Chart Area */}
                  <div className="w-full relative mt-2 select-none">
                    <svg
                      viewBox={`0 0 ${chartMetrics.width} ${chartMetrics.height}`}
                      className="w-full h-auto overflow-visible"
                    >
                      <defs>
                        {/* Pure Emerald Mint Gradient */}
                        <linearGradient id="mintGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#3058ae" stopOpacity="0.32" />
                          <stop offset="50%" stopColor="#3058ae" stopOpacity="0.08" />
                          <stop offset="100%" stopColor="#3058ae" stopOpacity="0.0" />
                        </linearGradient>

                        <filter id="mintGlow" x="-20%" y="-20%" width="140%" height="140%">
                          <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor="#3058ae" floodOpacity="0.7" />
                        </filter>
                      </defs>

                      {/* Dotted horizontal benchmark lines */}
                      <line
                        x1={chartMetrics.padL}
                        y1={chartMetrics.padT}
                        x2={chartMetrics.padL + chartMetrics.plotW}
                        y2={chartMetrics.padT}
                        stroke="#2e3036"
                        strokeDasharray="4 4"
                      />
                      <line
                        x1={chartMetrics.padL}
                        y1={chartMetrics.padT + chartMetrics.plotH / 2}
                        x2={chartMetrics.padL + chartMetrics.plotW}
                        y2={chartMetrics.padT + chartMetrics.plotH / 2}
                        stroke="#2e3036"
                        strokeDasharray="4 4"
                      />
                      <line
                        x1={chartMetrics.padL}
                        y1={chartMetrics.padT + chartMetrics.plotH}
                        x2={chartMetrics.padL + chartMetrics.plotW}
                        y2={chartMetrics.padT + chartMetrics.plotH}
                        stroke="#2e3036"
                      />

                      {/* Area Fill */}
                      {chartMetrics.mainArea && (
                        <path d={chartMetrics.mainArea} fill="url(#mintGrad)" />
                      )}

                      {/* Spline Line */}
                      {chartMetrics.mainLine && (
                        <path
                          d={chartMetrics.mainLine}
                          fill="none"
                          stroke="#3058ae"
                          strokeWidth="2.75"
                          filter="url(#mintGlow)"
                        />
                      )}

                      {/* Points & Interactive Tracker */}
                      {chartMetrics.points.map((pt, i) => {
                        const isHovered = hoveredChartPoint?.date === pt.date;
                        const isPeak = chartMetrics.peakPoint?.date === pt.date;

                        return (
                          <g key={`pt-${i}`}>
                            {/* Target Peak Ring (Reference 1 Inspiration) */}
                            {isPeak && !isHovered && (
                              <g>
                                <circle
                                  cx={pt.x}
                                  cy={pt.y}
                                  r="9"
                                  fill="none"
                                  stroke="#3058ae"
                                  strokeWidth="1.5"
                                  className="animate-ping origin-center opacity-60"
                                />
                                <circle
                                  cx={pt.x}
                                  cy={pt.y}
                                  r="5"
                                  fill="#ffffff"
                                  stroke="#3058ae"
                                  strokeWidth="2.5"
                                />
                              </g>
                            )}

                            {/* Point Dot */}
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r={isHovered ? '6' : '3'}
                              fill={isHovered ? '#ffffff' : '#3058ae'}
                              stroke="#1c1c21"
                              strokeWidth="1.5"
                              className="transition-all cursor-pointer"
                            />

                            {/* Transparent hit target for hover */}
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r="16"
                              fill="transparent"
                              className="cursor-pointer"
                              onMouseEnter={() => setHoveredChartPoint(pt)}
                              onMouseLeave={() => setHoveredChartPoint(null)}
                            />
                          </g>
                        );
                      })}

                      {/* X-axis date labels */}
                      {chartMetrics.points.map((pt, idx) => {
                        const totalPts = chartMetrics.points.length;
                        const step = totalPts > 14 ? 4 : totalPts > 7 ? 2 : 1;
                        if (idx % step !== 0 && idx !== totalPts - 1) return null;

                        return (
                          <text
                            key={`lbl-${idx}`}
                            x={pt.x}
                            y={chartMetrics.padT + chartMetrics.plotH + 20}
                            fill="#71717a"
                            fontSize="10"
                            fontFamily="monospace"
                            textAnchor="middle"
                          >
                            {formatDateLabel(pt.date)}
                          </text>
                        );
                      })}
                    </svg>

                    {/* Floating Hover Tooltip */}
                    {hoveredChartPoint && (
                      <div
                        className="absolute pointer-events-none transform -translate-x-1/2 -translate-y-full mb-2 bg-[#18181c] border border-[#3058ae] px-3 py-1.5 rounded-xl shadow-2xl z-20 text-center"
                        style={{
                          left: `${(hoveredChartPoint.x / chartMetrics.width) * 100}%`,
                          top: `${(hoveredChartPoint.y / chartMetrics.height) * 100}%`,
                        }}
                      >
                        <span className="text-[10px] text-zinc-400 font-mono block">
                          {formatDateLabel(hoveredChartPoint.date)}
                        </span>
                        <span className="text-xs font-black text-[#60a5fa] font-mono">
                          {hoveredChartPoint.count} Pengunjung
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Chart Summary Footer Row */}
                  <div className="mt-5 pt-3.5 border-t border-[#2e3036] grid grid-cols-3 gap-2 text-center text-xs">
                    <div>
                      <span className="text-[10px] text-zinc-500 font-mono block uppercase">Hari Ini</span>
                      <span className="text-sm font-black text-white font-mono mt-0.5 block">
                        {analytics.today} user
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-500 font-mono block uppercase">Rata-Rata Harian</span>
                      <span className="text-sm font-black text-[#60a5fa] font-mono mt-0.5 block">
                        {chartMetrics.periodAvg} user/hari
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-500 font-mono block uppercase">Total Kumulatif</span>
                      <span className="text-sm font-black text-white font-mono mt-0.5 block">
                        {analytics.total} kunjungan
                      </span>
                    </div>
                  </div>
                </div>

                {/* RIGHT 1 COL: POPULAR SERVICES & CONVERSION CARD */}
                <div className="space-y-4">
                  {/* Quick Action Widget: Toko Status */}
                  <div className="bg-[#232428] border border-[#2e3036] rounded-2xl p-5">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                        Status Toko
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#3058ae]/15 text-[#60a5fa] text-[10px] font-mono font-bold">
                        Buka Normal
                      </span>
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed mb-3">
                      Nomor WhatsApp aktif untuk menerima pesanan: <span className="font-mono text-white font-bold">+{settings.wa_number}</span>
                    </p>
                    <div className="space-y-1.5 mb-4 text-[11px]">
                      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#1c1c21] border border-[#2e3036]">
                        <span className="text-zinc-400 flex items-center gap-1.5">
                          <BellRing className="w-3 h-3 text-emerald-400" />
                          <span>Saluran WA</span>
                        </span>
                        {settings.wa_channel_url ? (
                          <a
                            href={normalizeExternalUrl(settings.wa_channel_url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-400 hover:underline font-mono flex items-center gap-1"
                          >
                            <span>Aktif</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        ) : (
                          <span className="text-zinc-500 font-mono">Belum diisi</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#1c1c21] border border-[#2e3036]">
                        <span className="text-zinc-400 flex items-center gap-1.5">
                          <Users className="w-3 h-3 text-[#60a5fa]" />
                          <span>Grup Komunitas</span>
                        </span>
                        {settings.wa_group_url ? (
                          <a
                            href={normalizeExternalUrl(settings.wa_group_url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#60a5fa] hover:underline font-mono flex items-center gap-1"
                          >
                            <span>Aktif</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        ) : (
                          <span className="text-zinc-500 font-mono">Belum diisi</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#1c1c21] border border-rose-500/20">
                        <span className="text-zinc-400 flex items-center gap-1.5">
                          <ShieldAlert className="w-3 h-3 text-rose-400" />
                          <span>Blacklist Scammer</span>
                        </span>
                        {settings.wa_blacklist_url ? (
                          <a
                            href={normalizeExternalUrl(settings.wa_blacklist_url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-rose-400 hover:underline font-mono flex items-center gap-1"
                          >
                            <span>Aktif</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        ) : (
                          <span className="text-zinc-500 font-mono">Belum diisi</span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => setActiveTab('settings')}
                      className="w-full py-2 px-3 rounded-xl bg-[#1c1c21] border border-[#2e3036] hover:border-[#3058ae] text-xs font-bold text-zinc-300 hover:text-white transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5 text-[#60a5fa]" />
                      <span>Ubah Link, Pengaturan &amp; PIN</span>
                    </button>
                  </div>

                  {/* Popular Services Mini-List */}
                  <div className="bg-[#232428] border border-[#2e3036] rounded-2xl p-5">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#60a5fa]" />
                        <span>Layanan Terlaris</span>
                      </h4>
                      <button
                        onClick={() => setActiveTab('products')}
                        className="text-[11px] font-bold text-[#60a5fa] hover:underline"
                      >
                        Lihat Semua
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {products.slice(0, 3).map((p, i) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between p-2 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-xs"
                        >
                          <div className="truncate pr-2">
                            <span className="text-white font-bold truncate block">{p.name}</span>
                            <span className="text-[10px] font-mono text-zinc-400">{formatRupiah(p.price)}</span>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-[#1c1c1f] text-[#60a5fa] text-[10px] font-mono font-bold shrink-0">
                            Stok: {p.stock}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: MANAJEMEN STOK REALTIME                                 */}
          {/* ============================================================== */}
          {activeTab === 'stock' && (
            <div className="space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-white uppercase font-mono">
                    Manajemen Stok Realtime
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Ubah jumlah stok dengan tombol + / - dan simpan. Indikator di halaman publik langsung tersinkron seketika.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari layanan..."
                      className="pl-8 pr-3 py-2 rounded-xl bg-[#232428] border border-[#2e3036] text-xs text-white focus:outline-none focus:border-[#3058ae] w-48 sm:w-60"
                    />
                  </div>

                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value as any)}
                    className="px-3 py-2 rounded-xl bg-[#232428] border border-[#2e3036] text-xs text-white font-semibold focus:outline-none"
                  >
                    <option value="ALL">Semua Kategori</option>
                    <option value="PROMO">Produk Promo</option>
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Stock Items Container */}
              <div className="bg-[#232428] border border-[#2e3036] rounded-2xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#1c1c21] text-zinc-400 border-b border-[#2e3036] uppercase text-[10px] tracking-wider font-semibold">
                      <tr>
                        <th className="py-3.5 px-4">Nama Produk &amp; Layanan</th>
                        <th className="py-3.5 px-4">Kategori</th>
                        <th className="py-3.5 px-4">Harga</th>
                        <th className="py-3.5 px-4 text-center">Status Stok</th>
                        <th className="py-3.5 px-4 text-center">Ubah Jumlah Stok</th>
                        <th className="py-3.5 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2e3036]">
                      {filteredProducts.map((p) => {
                        const currentVal = stockInputs[p.id] ?? p.stock;
                        const isSaving = savingStockId === p.id;
                        const hasChanged = currentVal !== p.stock;

                        return (
                          <tr key={p.id} className="hover:bg-[#0e1611]/60 transition-colors">
                            <td className="py-3.5 px-4 font-semibold text-white">
                              <div className="flex items-center gap-2 flex-wrap">
                                {isActivePromoProduct(p) && (
                                  <Zap className="w-3.5 h-3.5 text-[#60a5fa] fill-[#3058ae] shrink-0" />
                                )}
                                <span>{p.name}</span>
                                {!p.is_active && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-zinc-900 border border-zinc-700 text-zinc-400">
                                    Disembunyikan
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#1c1c21] border border-[#2e3036] text-zinc-300 font-mono">
                                {p.category}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-mono font-bold text-white">
                              {formatRupiah(p.price)}
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono ${
                                  p.stock > 0
                                    ? 'bg-[#1c1c1f] text-[#60a5fa] border border-[#2e3036]'
                                    : 'bg-rose-500/20 text-rose-300 border border-rose-500/50 uppercase'
                                }`}
                              >
                                {p.stock > 0 ? `Ready: ${p.stock}` : 'Stok Habis'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <div className="inline-flex items-center gap-2 bg-[#1c1c21] border border-[#2e3036] rounded-xl p-1">
                                <button
                                  type="button"
                                  onClick={() => handleStockChange(p.id, -1)}
                                  className="w-7 h-7 rounded-lg bg-[#232428] hover:bg-[#2e3036] text-zinc-300 hover:text-white flex items-center justify-center font-bold text-sm transition-colors"
                                >
                                  -
                                </button>
                                <span className="w-8 text-center font-mono font-bold text-white text-xs">
                                  {currentVal}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleStockChange(p.id, 1)}
                                  className="w-7 h-7 rounded-lg bg-[#232428] hover:bg-[#2e3036] text-zinc-300 hover:text-white flex items-center justify-center font-bold text-sm transition-colors"
                                >
                                  +
                                </button>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => handleSaveStock(p.id)}
                                disabled={isSaving || !hasChanged}
                                className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all ${
                                  hasChanged
                                    ? 'bg-[#3058ae] text-white hover:bg-[#2563eb] shadow-sm'
                                    : 'bg-[#1c1c21] text-zinc-600 border border-[#2e3036] cursor-not-allowed'
                                }`}
                              >
                                {isSaving ? 'Menyimpan...' : 'Simpan'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: KATALOG PRODUK & PROMO                                 */}
          {/* ============================================================== */}
          {activeTab === 'products' && (
            <div className="space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-white uppercase font-mono">
                    Katalog Produk &amp; Promo
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Tambah layanan baru, atur harga diskon, atau nonaktifkan produk sementara.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari layanan..."
                      className="pl-8 pr-3 py-2 rounded-xl bg-[#232428] border border-[#2e3036] text-xs text-white focus:outline-none focus:border-[#3058ae] w-48 sm:w-60"
                    />
                  </div>

                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value as 'ALL' | 'PROMO' | ProductCategory)}
                    className="px-3 py-2 rounded-xl bg-[#232428] border border-[#2e3036] text-xs text-white font-semibold focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">Semua Kategori ({categoryCounts.ALL ?? 0})</option>
                    <option value="PROMO">Produk Promo ({categoryCounts.PROMO ?? 0})</option>
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat} ({categoryCounts[cat] ?? 0})
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={() => openProductModal()}
                    className="px-4 py-2 rounded-xl bg-[#3058ae] text-white hover:bg-[#2563eb] font-black text-xs flex items-center gap-2 shadow-md transition-all uppercase tracking-wide cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ Tambah Layanan</span>
                  </button>
                </div>
              </div>

              {/* Products Grid */}
              {filteredProducts.length === 0 ? (
                <div className="bg-[#232428] border border-[#2e3036] rounded-2xl p-8 text-center">
                  <p className="text-sm font-semibold text-zinc-300">
                    Tidak ada layanan yang sesuai dengan filter saat ini.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('ALL');
                      setSearchQuery('');
                    }}
                    className="mt-3 px-4 py-1.5 rounded-lg bg-[#1c1c21] border border-[#2e3036] hover:border-[#3058ae] text-xs text-[#60a5fa] font-semibold cursor-pointer"
                  >
                    Reset Filter
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredProducts.map((p) => (
                    <div
                      key={p.id}
                      className="bg-[#232428] border border-[#2e3036] hover:border-[#3058ae]/40 rounded-2xl p-4 flex flex-col justify-between transition-all"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <span className="text-[9px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-[#1c1c21] border border-[#2e3036] text-zinc-400">
                            {p.category}
                          </span>
                          <div className="flex items-center gap-1">
                            {!p.is_active && (
                              <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-400">
                                Disembunyikan
                              </span>
                            )}
                            {isActivePromoProduct(p) && (
                              <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded bg-[#3058ae] text-white">
                                PROMO
                              </span>
                            )}
                          </div>
                        </div>
                        <h4 className="font-bold text-white text-sm mb-2 leading-snug">
                          {p.name}
                        </h4>
                        <div className="flex items-baseline gap-2 mb-3">
                          <span className="text-lg font-black text-[#60a5fa] font-mono">
                            {formatRupiah(p.price)}
                          </span>
                          {p.original_price && (
                            <span className="text-xs text-zinc-500 line-through font-mono">
                              {formatRupiah(p.original_price)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#2e3036] flex items-center justify-between">
                        <span className="text-xs font-mono text-zinc-400">
                          Stok:{' '}
                          <strong className={p.stock > 0 ? 'text-white' : 'text-rose-400'}>
                            {p.stock > 0 ? p.stock : '0 (Habis)'}
                          </strong>
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => openProductModal(p)}
                            className="px-2.5 py-1 rounded-lg bg-[#1c1c21] border border-[#2e3036] hover:border-zinc-700 text-zinc-300 text-xs font-semibold cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(p.id)}
                            className="p-1 rounded-lg hover:bg-rose-950/40 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
                            title="Hapus"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 4: BUKTI TRANSAKSI & TESTIMONI                            */}
          {/* ============================================================== */}
          {activeTab === 'transactions' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-white uppercase font-mono">
                    Bukti Transaksi &amp; Testimoni ({transactions.length})
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Kelola tangkapan layar bukti pengerjaan joki &amp; ulasan bintang 5 dari pembeli.
                  </p>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                  <button
                    onClick={() => setActiveTab('testimonials')}
                    className="px-3.5 py-2 rounded-xl bg-[#2a2416] hover:bg-amber-600/30 text-amber-300 border border-amber-500/40 font-bold text-xs flex items-center gap-1.5 shadow-md transition-all uppercase tracking-wide cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>Studio Kartu &amp; Saluran (HD)</span>
                  </button>

                  <button
                    onClick={() => openTrxModal()}
                    className="px-4 py-2 rounded-xl bg-[#3058ae] text-white hover:bg-[#2563eb] font-black text-xs flex items-center gap-2 shadow-md transition-all uppercase tracking-wide cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ Tambah Bukti</span>
                  </button>
                </div>
              </div>

              {/* Transactions Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {transactions.map((trx) => (
                  <div
                    key={trx.id}
                    className="bg-[#232428] border border-[#2e3036] rounded-2xl p-4 flex flex-col justify-between"
                  >
                    <div>
                      {trx.image_url ? (
                        <div className="w-full h-36 rounded-xl bg-black overflow-hidden mb-3 border border-[#2e3036]">
                          <img
                            src={trx.image_url}
                            alt={trx.service_name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="w-full h-24 rounded-xl bg-[#1c1c21] border border-[#2e3036] flex items-center justify-center text-zinc-600 mb-3">
                          <ImageIcon className="w-6 h-6" />
                        </div>
                      )}

                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-white text-sm truncate">
                          {trx.buyer_name}
                        </span>
                        <div className="flex items-center gap-0.5 text-[#60a5fa]">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3 h-3 ${s <= (trx.rating || 5) ? 'fill-[#3058ae] text-[#60a5fa]' : 'text-zinc-700'}`}
                            />
                          ))}
                        </div>
                      </div>

                      <p className="text-xs text-[#60a5fa] font-semibold font-mono truncate">
                        {trx.service_name}
                      </p>
                      {trx.notes && (
                        <p className="text-xs text-zinc-400 mt-2 line-clamp-2 italic">
                          &ldquo;{trx.notes}&rdquo;
                        </p>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#2e3036] flex items-center justify-between text-xs">
                      <span className="text-zinc-500 font-mono text-[10px]">
                        {formatReviewDate(trx.date, trx.created_at, trx.id)}
                      </span>
                      <button
                        onClick={() => handleDeleteTrx(trx.id)}
                        className="text-zinc-500 hover:text-rose-400 p-1 transition-colors"
                        title="Hapus"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 5: PENGATURAN TOKO & PIN                                  */}
          {/* ============================================================== */}
          {activeTab === 'settings' && (
            <div className="max-w-2xl bg-[#232428] border border-[#2e3036] rounded-2xl p-6 sm:p-7">
              <div className="mb-6 pb-4 border-b border-[#2e3036]">
                <h2 className="text-xl font-bold text-white uppercase font-mono">
                  Pengaturan Toko &amp; Keamanan
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Ubah nomor WhatsApp admin, link saluran &amp; grup komunitas, teks pengumuman berjalan, serta PIN keamanan panel.
                </p>
              </div>

              <form onSubmit={handleSaveSettings} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1.5 uppercase">
                    Nama Toko:
                  </label>
                  <input
                    type="text"
                    value={settings.store_name}
                    onChange={(e) => setSettings({ ...settings, store_name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white text-xs font-mono focus:outline-none focus:border-[#3058ae]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1.5 uppercase">
                    Tagline Toko:
                  </label>
                  <input
                    type="text"
                    value={settings.tagline}
                    onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white text-xs font-mono focus:outline-none focus:border-[#3058ae]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1.5 uppercase">
                    Nomor WhatsApp Admin (Awali 62):
                  </label>
                  <input
                    type="text"
                    value={settings.wa_number}
                    onChange={(e) => setSettings({ ...settings, wa_number: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white text-xs font-mono focus:outline-none focus:border-[#3058ae]"
                  />
                </div>

                {/* Link Saluran & Grup WhatsApp Resmi */}
                <div className="p-4 rounded-xl bg-[#19191d] border border-[#2e3036] space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h3 className="text-xs font-bold text-white uppercase font-mono tracking-wider flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-[#60a5fa]" />
                        <span>Link Saluran &amp; Grup WhatsApp Resmi</span>
                      </h3>
                      <p className="text-[10px] text-zinc-400 mt-0.5">
                        Otomatis tersinkron ke bagian Saluran &amp; Grup di halaman utama, Footer, tombol Floating WA, dan Editor Testimoni.
                      </p>
                    </div>
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-[#3058ae] hover:bg-[#2563eb] text-white font-bold text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Save className="w-3 h-3" />
                      <span>Simpan Link</span>
                    </button>
                  </div>

                  {/* Link Saluran WhatsApp */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                      <label className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                        <BellRing className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Link Saluran WhatsApp (Channel)</span>
                      </label>
                      <span className="text-[10px] text-emerald-400 font-mono">
                        Dipakai di Web &amp; Tombol Buka Saluran Testi
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={settings.wa_channel_url || ''}
                        onChange={(e) => setSettings({ ...settings, wa_channel_url: e.target.value })}
                        placeholder="https://whatsapp.com/channel/..."
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white text-xs font-mono focus:outline-none focus:border-[#3058ae]"
                      />
                      {settings.wa_channel_url?.trim() && (
                        <a
                          href={normalizeExternalUrl(settings.wa_channel_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-2.5 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors"
                          title="Tes buka link saluran WhatsApp"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Tes</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Link Grup Komunitas WhatsApp */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                      <label className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#60a5fa]" />
                        <span>Link Grup WhatsApp (Komunitas / Mabar)</span>
                      </label>
                      <span className="text-[10px] text-[#60a5fa] font-mono">
                        Dipakai di WhatsApp Hub, Footer &amp; Floating WA
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={settings.wa_group_url || ''}
                        onChange={(e) => setSettings({ ...settings, wa_group_url: e.target.value })}
                        placeholder="https://chat.whatsapp.com/..."
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white text-xs font-mono focus:outline-none focus:border-[#3058ae]"
                      />
                      {settings.wa_group_url?.trim() && (
                        <a
                          href={normalizeExternalUrl(settings.wa_group_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-2.5 rounded-xl bg-[#3058ae]/20 hover:bg-[#3058ae]/30 border border-[#3058ae]/40 text-blue-300 text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors"
                          title="Tes buka link grup WhatsApp"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Tes</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Link Saluran List Blacklist Scammer */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                      <label className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                        <span>Link Saluran List Blacklist Scammer</span>
                      </label>
                      <span className="text-[10px] text-rose-400 font-mono">
                        Dipakai di WhatsApp Hub, Footer &amp; Floating WA
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={settings.wa_blacklist_url || ''}
                        onChange={(e) => setSettings({ ...settings, wa_blacklist_url: e.target.value })}
                        placeholder="https://whatsapp.com/channel/..."
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#1c1c21] border border-rose-500/30 text-white text-xs font-mono focus:outline-none focus:border-rose-400"
                      />
                      {settings.wa_blacklist_url?.trim() && (
                        <a
                          href={normalizeExternalUrl(settings.wa_blacklist_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors"
                          title="Tes buka link saluran List Blacklist Scammer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Tes</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1.5 uppercase">
                    Pengumuman Berjalan (Top Announcement):
                  </label>
                  <textarea
                    rows={2}
                    value={settings.announcement}
                    onChange={(e) => setSettings({ ...settings, announcement: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white text-xs focus:outline-none focus:border-[#3058ae]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1.5 uppercase">
                    PIN Akses Panel Admin:
                  </label>
                  <input
                    type="password"
                    value={settings.admin_pin || ''}
                    onChange={(e) => setSettings({ ...settings, admin_pin: e.target.value })}
                    placeholder="Masukkan PIN baru jika ingin mengganti..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white text-xs font-mono tracking-widest focus:outline-none focus:border-[#3058ae]"
                  />
                </div>

                {/* QR Code Payments */}
                <div className="pt-4 border-t border-[#2e3036] space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h3 className="text-xs font-bold text-white uppercase font-mono tracking-wider flex items-center gap-1.5">
                      💳 Foto QR Pembayaran (Lokal &amp; Mancanegara)
                    </h3>
                    <span className="text-[10px] text-zinc-400 font-mono">
                      DANA (Lokal) • GoPay Merchant (Luar Negeri)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* DANA Bisnis */}
                    <div className="p-3 bg-[#19191d] border border-[#2e3036] rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="block text-[11px] font-bold text-zinc-200">
                          🇮🇩 QR DANA Bisnis (Nauval Store):
                        </label>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400">
                          NMID: ID1023265300765
                        </span>
                      </div>
                      <input
                        type="text"
                        value={settings.qr_dana_url || '/qris-dana.jpg'}
                        onChange={(e) => setSettings({ ...settings, qr_dana_url: e.target.value })}
                        placeholder="/qris-dana.jpg"
                        className="w-full px-3 py-2 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white text-xs font-mono focus:outline-none focus:border-[#3058ae]"
                      />
                      <div className="flex items-center gap-3 pt-1">
                        <img
                          src={settings.qr_dana_url || '/qris-dana.jpg'}
                          alt="QR DANA Preview"
                          className="w-16 h-20 object-cover rounded-lg border border-[#2e3036] bg-white p-0.5"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = '/qris-dana.jpg';
                          }}
                        />
                        <div className="text-[10px] text-zinc-400 space-y-0.5">
                          <p className="font-bold text-white">Nauval Store</p>
                          <p>Otomatis dikirim untuk customer nomor <span className="font-mono text-emerald-400">+62</span></p>
                        </div>
                      </div>
                    </div>

                    {/* GoPay Merchant */}
                    <div className="p-3 bg-[#19191d] border border-[#2e3036] rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="block text-[11px] font-bold text-zinc-200">
                          🇲🇾 🇸🇬 QR GoPay Merchant (Cross-Border):
                        </label>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-400">
                          NMID: ID1026555508633
                        </span>
                      </div>
                      <input
                        type="text"
                        value={settings.qr_gopay_url || '/qris-gopay.jpg'}
                        onChange={(e) => setSettings({ ...settings, qr_gopay_url: e.target.value })}
                        placeholder="/qris-gopay.jpg"
                        className="w-full px-3 py-2 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white text-xs font-mono focus:outline-none focus:border-[#3058ae]"
                      />
                      <div className="flex items-center gap-3 pt-1">
                        <img
                          src={settings.qr_gopay_url || '/qris-gopay.jpg'}
                          alt="QR GoPay Preview"
                          className="w-16 h-20 object-cover rounded-lg border border-[#2e3036] bg-white p-0.5"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = '/qris-gopay.jpg';
                          }}
                        />
                        <div className="text-[10px] text-zinc-400 space-y-0.5">
                          <p className="font-bold text-white">M. NAUVAL PIQHAN VIYANA, GAMING</p>
                          <p>Otomatis dikirim untuk customer nomor <span className="font-mono text-purple-400">+60 / +65</span> (DuitNow/NETS)</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* WhatsApp Notification Templates */}
                <div className="pt-4 border-t border-[#2e3036] space-y-3">
                  <h3 className="text-xs font-bold text-white uppercase font-mono tracking-wider flex items-center gap-1.5">
                    💬 Template Notifikasi WhatsApp Otomatis
                  </h3>
                  <p className="text-[10px] text-zinc-400">
                    Variabel yang dapat digunakan: <code className="text-blue-400 font-mono">{"{nama}"}</code>, <code className="text-blue-400 font-mono">{"{layanan}"}</code>, <code className="text-blue-400 font-mono">{"{nominal}"}</code>, <code className="text-blue-400 font-mono">{"{username}"}</code>
                  </p>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-[11px] font-bold text-amber-300 mb-1">
                        1. Pesan Saat Status: PERLU DIPROSES (Antrean)
                      </label>
                      <textarea
                        rows={3}
                        value={settings.msg_template_queued || ''}
                        onChange={(e) => setSettings({ ...settings, msg_template_queued: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white text-xs font-mono focus:outline-none focus:border-[#3058ae]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-blue-300 mb-1">
                        2. Pesan Saat Status: ON PROCESS (Sedang Dijoki)
                      </label>
                      <textarea
                        rows={3}
                        value={settings.msg_template_on_process || ''}
                        onChange={(e) => setSettings({ ...settings, msg_template_on_process: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white text-xs font-mono focus:outline-none focus:border-[#3058ae]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-emerald-300 mb-1">
                        3. Pesan Saat Status: SELESAI (Done &amp; Minta Ulasan Web)
                      </label>
                      <textarea
                        rows={3}
                        value={settings.msg_template_completed || ''}
                        onChange={(e) => setSettings({ ...settings, msg_template_completed: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white text-xs font-mono focus:outline-none focus:border-[#3058ae]"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#2e3036] flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#3058ae] text-white hover:bg-[#2563eb] font-black text-xs uppercase tracking-wide shadow-md transition-all"
                  >
                    Simpan Pengaturan
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* ============================================================== */}
        {/* 4. MOBILE BOTTOM NAVIGATION BAR                                */}
        {/* ============================================================== */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#18181c]/95 border-t border-[#2e3036] backdrop-blur-xl px-1 py-1.5 pb-safe flex items-center justify-around overflow-x-auto no-scrollbar select-none">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={`mobile-nav-${item.id}`}
                onClick={() => setActiveTab(item.id as any)}
                className={`flex flex-col items-center justify-center py-1.5 px-2 min-h-[44px] rounded-xl text-[10px] font-bold transition-all cursor-pointer ${
                  isActive ? 'text-[#60a5fa]' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <Icon className={`w-4 h-4 mb-0.5 ${isActive ? 'text-[#60a5fa]' : 'text-zinc-500'}`} />
                <span className="truncate max-w-[68px]">{item.shortLabel || item.label.split(' ')[0]}</span>
              </button>
            );
          })}
        </nav>
      </main>

      {/* ============================================================== */}
      {/* PRODUCT FORM MODAL                                             */}
      {/* ============================================================== */}
      {isProductModalOpen && editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-[#232428] border border-[#2e3036] rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#2e3036]">
              <h3 className="font-mono font-black text-base text-white uppercase">
                {editingProduct.id ? 'Edit Layanan' : 'Tambah Layanan Baru'}
              </h3>
              <button
                onClick={() => setIsProductModalOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-zinc-300 mb-1">Nama Layanan:</label>
                <input
                  type="text"
                  required
                  value={editingProduct.name || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  placeholder="Contoh: Joki Quest Godhuman Blox Fruit"
                  className="w-full px-3 py-2 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white focus:outline-none focus:border-[#3058ae]"
                />
              </div>

              <div>
                <label className="block font-bold text-zinc-300 mb-1">Kategori:</label>
                <select
                  value={editingProduct.category}
                  onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value as ProductCategory })}
                  className="w-full px-3 py-2 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white focus:outline-none"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-zinc-300 mb-1">Harga Final (Rp):</label>
                  <input
                    type="number"
                    required
                    value={editingProduct.price || 0}
                    onChange={(e) => setEditingProduct({ ...editingProduct, price: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white font-mono focus:outline-none focus:border-[#3058ae]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-zinc-300 mb-1">Harga Coret (Opsional):</label>
                  <input
                    type="number"
                    value={editingProduct.original_price || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, original_price: e.target.value ? Number(e.target.value) : null })}
                    placeholder="Rp..."
                    className="w-full px-3 py-2 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white font-mono focus:outline-none focus:border-[#3058ae]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-zinc-300 mb-1">Jumlah Stok:</label>
                  <input
                    type="number"
                    min="0"
                    value={editingProduct.stock ?? 0}
                    onChange={(e) => {
                      const nextStock = Math.max(0, Number(e.target.value));
                      setEditingProduct({
                        ...editingProduct,
                        stock: nextStock,
                        ...(nextStock > 0 && editingProduct.is_active === false ? { is_active: true } : {}),
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white font-mono focus:outline-none focus:border-[#3058ae]"
                  />
                </div>
                <div className="flex flex-col justify-center gap-2 pt-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingProduct.is_discount)}
                      onChange={(e) => setEditingProduct({ ...editingProduct, is_discount: e.target.checked })}
                      className="rounded bg-[#1c1c21] border-[#2e3036] text-[#60a5fa] focus:ring-0"
                    />
                    <span className="font-bold text-zinc-200">Tandai Promo</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingProduct.is_active !== false}
                      onChange={(e) => setEditingProduct({ ...editingProduct, is_active: e.target.checked })}
                      className="rounded bg-[#1c1c21] border-[#2e3036] text-[#60a5fa] focus:ring-0"
                    />
                    <span className="font-bold text-zinc-300">Tampil di Web</span>
                  </label>
                </div>
              </div>
              {Number(editingProduct.stock ?? 0) <= 0 &&
                Boolean(
                  editingProduct.is_discount ||
                    (editingProduct.original_price &&
                      Number(editingProduct.original_price) > Number(editingProduct.price || 0))
                ) && (
                  <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2">
                    Catatan: Item promo dengan stok 0 otomatis dihapus label Promonya dan ditampilkan di urutan paling belakang.
                  </p>
                )}

              <div className="flex justify-end gap-2.5 pt-4 border-t border-[#2e3036]">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#1c1c21] text-zinc-300 font-bold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#3058ae] text-white font-black uppercase tracking-wide"
                >
                  Simpan Produk
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TRANSACTION PROOF FORM MODAL                                   */}
      {/* ============================================================== */}
      {isTrxModalOpen && editingTrx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-[#232428] border border-[#2e3036] rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#2e3036]">
              <h3 className="font-mono font-black text-base text-white uppercase">
                {editingTrx.id ? 'Edit Bukti' : 'Tambah Bukti Transaksi'}
              </h3>
              <button
                onClick={() => setIsTrxModalOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTrx} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-zinc-300 mb-1">Nama Pembeli:</label>
                <input
                  type="text"
                  required
                  value={editingTrx.buyer_name || ''}
                  onChange={(e) => setEditingTrx({ ...editingTrx, buyer_name: e.target.value })}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full px-3 py-2 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white focus:outline-none focus:border-[#3058ae]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-zinc-300 mb-1">Kategori:</label>
                  <select
                    value={editingTrx.category || 'JOKI FISCH'}
                    onChange={(e) => setEditingTrx({ ...editingTrx, category: e.target.value as ProductCategory })}
                    className="w-full px-3 py-2 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white focus:outline-none"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-zinc-300 mb-1">Rating Bintang:</label>
                  <select
                    value={editingTrx.rating || 5}
                    onChange={(e) => setEditingTrx({ ...editingTrx, rating: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white focus:outline-none"
                  >
                    <option value={5}>5 Bintang (Puas Banget)</option>
                    <option value={4}>4 Bintang</option>
                    <option value={3}>3 Bintang</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-zinc-300 mb-1">Layanan / Item:</label>
                  <input
                    type="text"
                    required
                    value={editingTrx.service_name || ''}
                    onChange={(e) => setEditingTrx({ ...editingTrx, service_name: e.target.value })}
                    placeholder="Contoh: Rod of The Depths"
                    className="w-full px-3 py-2 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white focus:outline-none focus:border-[#3058ae]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-zinc-300 mb-1">Nominal (Rp):</label>
                  <input
                    type="number"
                    value={editingTrx.amount || 50000}
                    onChange={(e) => setEditingTrx({ ...editingTrx, amount: Number(e.target.value) })}
                    placeholder="50000"
                    className="w-full px-3 py-2 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white font-mono focus:outline-none focus:border-[#3058ae]"
                  />
                </div>
              </div>

              {/* Image Upload Area */}
              <div>
                <label className="block font-bold text-zinc-300 mb-1">Foto Bukti / Screenshot:</label>
                <input
                  ref={trxFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleTrxImageUpload}
                  className="hidden"
                />

                {editingTrx.image_url ? (
                  <div className="relative rounded-xl overflow-hidden border border-[#2e3036] bg-black">
                    <img
                      src={editingTrx.image_url}
                      alt="Preview"
                      className="w-full h-32 object-cover"
                    />
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center gap-2 opacity-0 hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => trxFileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-lg bg-zinc-800 text-white font-bold"
                      >
                        Ganti Foto
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingTrx({ ...editingTrx, image_url: '' })}
                        className="px-3 py-1.5 rounded-lg bg-rose-900 text-rose-200 font-bold"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => trxFileInputRef.current?.click()}
                    className="border-2 border-dashed border-[#2e3036] hover:border-[#3058ae] rounded-xl p-5 text-center cursor-pointer bg-[#1c1c21] transition-colors flex flex-col items-center justify-center gap-2"
                  >
                    {isProcessingTrxImage ? (
                      <>
                        <Loader2 className="w-5 h-5 text-[#60a5fa] animate-spin" />
                        <span className="text-zinc-400">Mengompres gambar...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-5 h-5 text-[#60a5fa]" />
                        <span className="text-zinc-300 font-bold">Pilih Screenshot Bukti</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-zinc-300 mb-1">Catatan / Ulasan Pembeli:</label>
                <textarea
                  rows={2}
                  value={editingTrx.notes || ''}
                  onChange={(e) => setEditingTrx({ ...editingTrx, notes: e.target.value })}
                  placeholder="Komentar kepuasan pembeli..."
                  className="w-full px-3 py-2 rounded-xl bg-[#1c1c21] border border-[#2e3036] text-white focus:outline-none focus:border-[#3058ae]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-[#2e3036]">
                <button
                  type="button"
                  onClick={() => setIsTrxModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#1c1c21] text-zinc-300 font-bold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isProcessingTrxImage}
                  className="px-5 py-2 rounded-xl bg-[#3058ae] text-white font-black uppercase tracking-wide"
                >
                  Simpan Bukti
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* SUPABASE SETUP HELPER MODAL                                    */}
      {/* ============================================================== */}
      {isSchemaModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-[#232428] border border-[#2e3036] rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-[#1c1c1f] border border-[#2e3036] flex items-center justify-center text-[#60a5fa]">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-white uppercase font-mono">
                  Status Database Supabase
                </h3>
                <p className="text-xs text-zinc-400">
                  {isSupabaseConfigured() ? 'Terkoneksi ke Cloud Supabase' : 'Mode Offline (Local Storage)'}
                </p>
              </div>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed mb-5">
              Skema SQL otomatis tersedia di file <code className="text-[#60a5fa] bg-black px-1 rounded">supabase-schema.sql</code>. Jalankan di SQL Editor Supabase untuk sinkronisasi cloud realtime.
            </p>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setIsSchemaModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#3058ae] text-white font-black text-xs"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Testimonial Card Generator Modal */}
      <TestimonialCardGenerator
        isOpen={isTestiGenOpen}
        onClose={() => setIsTestiGenOpen(false)}
        settings={settings}
        initialData={testiGenData}
        onSaveToWeb={handleSaveTestiToWeb}
      />
    </div>
  );
}
