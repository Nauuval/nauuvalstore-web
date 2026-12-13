'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search,
  Flame,
  Radio,
  Check,
  Sparkles,
  Zap,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
} from 'lucide-react';
import { Product, ProductCategory } from '@/types';
import { isActivePromoProduct, isVisibleOnStorefront } from '@/lib/store-service';
import ProductCard from './ProductCard';
import ProductCardSkeleton from './ProductCardSkeleton';
import PromoCarousel from './PromoCarousel';
import CountUp from './CountUp';

interface CatalogProps {
  products: Product[];
  onOrderProduct: (product: Product) => void;
  isRealtimeActive: boolean;
}

type TabType = 'ALL' | 'PROMO' | ProductCategory;

const TABS: TabType[] = [
  'ALL',
  'PROMO',
  'JOKI FISCH',
  'JOKI BLOX FRUIT',
  'KEBUTUHAN FISCH',
  'KEBUTUHAN BLOX FRUIT',
];

export default function Catalog({
  products,
  onOrderProduct,
  isRealtimeActive,
}: CatalogProps) {
  const [selectedTab, setSelectedTab] = useState<TabType>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyReadyStock, setOnlyReadyStock] = useState(false);
  const [sortBy, setSortBy] = useState<'default' | 'price-asc' | 'price-desc' | 'stock'>('default');

  // Page mode pagination state
  const [pageSize, setPageSize] = useState<number>(8); // 8 items default per batch/page
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isPageTransitioning, setIsPageTransitioning] = useState<boolean>(false);

  const catalogGridRef = useRef<HTMLDivElement>(null);

  // Dynamic Product Counts per Category Tab
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: products.filter((p) => isVisibleOnStorefront(p)).length,
      PROMO: products.filter((p) => isActivePromoProduct(p)).length,
    };
    TABS.forEach((tab) => {
      if (tab !== 'ALL' && tab !== 'PROMO') {
        counts[tab] = products.filter(
          (p) => isVisibleOnStorefront(p) && p.category === tab
        ).length;
      }
    });
    return counts;
  }, [products]);

  // Pinned Promo Products (Hanya tampilkan promo aktif yang stoknya masih ready > 0)
  const pinnedPromoProducts = useMemo(() => {
    return products.filter((p) => isActivePromoProduct(p));
  }, [products]);

  // Main filtered products
  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        if (!isVisibleOnStorefront(p)) return false;

        if (selectedTab === 'PROMO') {
          if (!isActivePromoProduct(p)) return false;
        } else if (selectedTab !== 'ALL') {
          if (p.category !== selectedTab) return false;
        }

        if (onlyReadyStock && p.stock <= 0) return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchName = p.name.toLowerCase().includes(q);
          const matchCat = p.category.toLowerCase().includes(q);
          if (!matchName && !matchCat) return false;
        }

        return true;
      })
      .sort((a, b) => {
        // Selalu letakkan produk yang stoknya habis (<= 0) di urutan paling belakang
        const aOut = a.stock <= 0;
        const bOut = b.stock <= 0;
        if (aOut !== bOut) return aOut ? 1 : -1;

        if (sortBy === 'default') {
          const aPromo = isActivePromoProduct(a);
          const bPromo = isActivePromoProduct(b);
          if (aPromo && !bPromo) return -1;
          if (!aPromo && bPromo) return 1;
          return (a.sort_order ?? 0) - (b.sort_order ?? 0);
        }
        if (sortBy === 'price-asc') return a.price - b.price;
        if (sortBy === 'price-desc') return b.price - a.price;
        if (sortBy === 'stock') return b.stock - a.stock;
        return 0;
      });
  }, [products, selectedTab, searchQuery, onlyReadyStock, sortBy]);

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedTab, searchQuery, onlyReadyStock, sortBy, pageSize]);

  // Total pages calculation
  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));

  // Sliced products for current page
  const displayedProducts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredProducts.slice(start, start + pageSize);
  }, [filteredProducts, currentPage, pageSize]);

  const handlePageChange = (newPage: number) => {
    const target = Math.max(1, Math.min(newPage, totalPages));
    if (target === currentPage) return;
    setIsPageTransitioning(true);
    setCurrentPage(target);
    if (catalogGridRef.current) {
      catalogGridRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setTimeout(() => {
      setIsPageTransitioning(false);
    }, 280);
  };

  const handleTabSelect = (tab: TabType) => {
    if (tab === selectedTab) return;
    setIsPageTransitioning(true);
    setSelectedTab(tab);
    setTimeout(() => {
      setIsPageTransitioning(false);
    }, 280);
  };

  const startItemIndex = filteredProducts.length > 0 ? (currentPage - 1) * pageSize + 1 : 0;
  const endItemIndex = Math.min(currentPage * pageSize, filteredProducts.length);
  const progressPercent =
    filteredProducts.length > 0
      ? Math.min(100, Math.round((endItemIndex / filteredProducts.length) * 100))
      : 0;

  // Smart page numbers array for desktop view (supports ellipsis if pages > 7)
  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (currentPage <= 4) {
      return [1, 2, 3, 4, 5, '...', totalPages];
    }
    if (currentPage >= totalPages - 3) {
      return [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
  }, [currentPage, totalPages]);

  return (
    <section id="catalog" className="py-14 sm:py-20 relative bg-[#1c1c21] scroll-mt-20">
      {/* Subtle Topo Grid Background */}
      <div className="absolute inset-0 bg-topo-grid opacity-25 pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 gsap-section-header">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#232428] border border-[#2e3036] text-zinc-300 text-xs font-semibold mb-3">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3058ae]" />
              <span>Katalog Layanan &amp; Stok</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-white uppercase tracking-tight font-mono">
              Katalog Layanan & Stok Realtime
            </h2>
            <p className="mt-2 text-zinc-400 text-xs sm:text-sm">
              Semua produk promo otomatis disematkan di bagian atas. Indikator stok dilengkapi sensor blip realtime.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl metallic-card text-xs font-semibold">
              <span className="text-xs">🌏</span>
              <span className="text-zinc-300 font-mono text-[11px]">
                🇲🇾 🇸🇬 🇹🇭 Cross-Border QR
              </span>
            </div>

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl metallic-card text-xs font-semibold">
              <span className="relative flex h-2 w-2">
                <span className="animate-radar-blip-fast absolute inline-flex h-full w-full rounded-full bg-[#3058ae] opacity-80" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#3058ae]" />
              </span>
              <span className="text-zinc-300 font-mono text-[11px]">
                {isRealtimeActive ? 'Realtime Supabase Sync' : 'Realtime Live Sync'}
              </span>
            </div>
          </div>
        </div>

        {/* Pinned Promo Rotating Carousel (Auto-rotating through all promo products) */}
        {selectedTab === 'ALL' && !searchQuery && pinnedPromoProducts.length > 0 && (
          <PromoCarousel
            promoProducts={pinnedPromoProducts}
            onOrderProduct={onOrderProduct}
          />
        )}

        {/* Category Tabs with Dynamic Count Pills & Count-Up */}
        <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-6 scrollbar-none no-scrollbar">
          {TABS.map((tab) => {
            const isSelected = selectedTab === tab;
            let label: string = tab;
            if (tab === 'ALL') label = 'SEMUA LAYANAN';
            if (tab === 'PROMO') label = 'PRODUK PROMO';

            const count = categoryCounts[tab] ?? 0;

            return (
              <button
                key={tab}
                onClick={() => handleTabSelect(tab)}
                className={`px-3.5 py-2 sm:px-4 sm:py-2.5 min-h-[40px] rounded-xl text-xs sm:text-sm font-bold tracking-wide transition-all whitespace-nowrap flex items-center gap-2 active:scale-95 cursor-pointer ${
                  isSelected
                    ? tab === 'PROMO'
                      ? 'promo-lime-badge shadow-md scale-[1.02]'
                      : 'bg-white text-black shadow-md'
                    : 'metallic-card text-zinc-300 hover:text-white'
                }`}
                aria-selected={isSelected}
                role="tab"
              >
                {tab === 'PROMO' && <Zap className="w-3.5 h-3.5 text-white shrink-0" aria-hidden="true" />}
                <span>{label}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
                    isSelected
                      ? tab === 'PROMO'
                        ? 'bg-[#1c1c1f] text-white'
                        : 'bg-zinc-800 text-white'
                      : 'bg-[#1c1c1f] border border-[#2e3036] text-zinc-400'
                  }`}
                >
                  <CountUp to={count} duration={500} />
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Filters */}
        <div className="p-4 rounded-2xl metallic-card mb-8 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari layanan (contoh: 'Depths', 'Godhuman', 'Level 1-2550', 'Fruit')..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-black/70 border border-[#2e3036] text-white placeholder:text-zinc-600 text-xs sm:text-sm focus:outline-none focus:border-[#3058ae] transition-all font-mono"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400 hover:text-white"
              >
                Reset
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setOnlyReadyStock(!onlyReadyStock)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all border ${
                onlyReadyStock
                  ? 'bg-white text-black border-white'
                  : 'bg-[#252629] text-zinc-400 border-[#2e3036] hover:text-white'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${onlyReadyStock ? 'bg-black' : 'bg-[#3058ae]'}`} />
              <span>Hanya Ready Stok</span>
            </button>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3 py-2 rounded-xl bg-black/60 border border-zinc-800 text-zinc-300 text-xs font-semibold focus:outline-none focus:border-white"
            >
              <option value="default">Urutan: Produk Promo Teratas</option>
              <option value="price-asc">Harga: Terendah</option>
              <option value="price-desc">Harga: Tertinggi</option>
              <option value="stock">Stok: Terbanyak</option>
            </select>
          </div>
        </div>

        {/* Product Grid Anchor */}
        <div ref={catalogGridRef} className="scroll-mt-28" />

        {/* Product Grid with Skeleton Loading, Staggered Reveal, and Page Transition */}
        {products.length === 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-5">
            {Array.from({ length: pageSize }).map((_, i) => (
              <ProductCardSkeleton key={`skeleton-${i}`} />
            ))}
          </div>
        ) : filteredProducts.length > 0 ? (
          <>
            <div
              className={`grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-5 transition-all duration-300 ${
                isPageTransitioning ? 'animate-page-transition opacity-60' : 'opacity-100'
              }`}
            >
              {displayedProducts.map((product, idx) => (
                <div
                  key={product.id}
                  className="animate-stagger-item"
                  style={{ animationDelay: `${idx * 45}ms` }}
                >
                  <ProductCard
                    product={product}
                    onOrder={onOrderProduct}
                  />
                </div>
              ))}
            </div>

            {/* Pagination Controls & Per Batch Option */}
            {filteredProducts.length > pageSize && (
              <div className="mt-10 pt-8 border-t border-[#133d2c]/60 flex flex-col items-center gap-4">
                {/* Progress Bar & Indikator Jumlah Produk */}
                <div className="w-full max-w-md text-center">
                  <div className="flex items-center justify-between text-xs font-mono text-zinc-400 mb-2 px-1">
                    <span>
                      Menampilkan <strong className="text-white font-price">{startItemIndex} - {endItemIndex}</strong> dari{' '}
                      <strong className="text-white font-price">
                        <CountUp to={filteredProducts.length} duration={400} />
                      </strong> Layanan
                    </span>
                    <span className="text-[#60a5fa] font-bold font-price">
                      {progressPercent}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-black overflow-hidden border border-[#2e3036]">
                    <div
                      className="h-full bg-gradient-to-r from-zinc-600 via-[#3058ae]/60 to-[#3058ae] transition-all duration-300 rounded-full"
                      style={{
                        width: `${progressPercent}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Mobile View (< sm): Compact, No-Overflow Pagination */}
                <div className="flex sm:hidden items-center justify-between w-full max-w-xs px-1 gap-2">
                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#252629] border border-[#2e3036] text-xs font-bold text-zinc-300 hover:text-white disabled:opacity-30 disabled:pointer-events-none active:scale-95 transition-all flex items-center justify-center gap-1 font-tech"
                    aria-label="Halaman Sebelumnya"
                  >
                    <ChevronLeft className="w-4 h-4 text-[#60a5fa]" />
                    <span>Sebelumnya</span>
                  </button>

                  {/* Interactive Page Indicator with direct page picker */}
                  <div className="relative px-3.5 py-2 rounded-xl bg-[#1c1c1f] border border-[#2e3036] text-center shrink-0 shadow-inner flex items-center justify-center gap-1.5 cursor-pointer hover:border-[#3058ae]/60 transition-colors">
                    <span className="text-xs font-mono font-bold text-[#60a5fa] font-price">
                      Hal {currentPage}
                    </span>
                    <span className="text-[11px] text-zinc-500 font-mono">/</span>
                    <span className="text-xs font-mono font-bold text-zinc-300 font-price">
                      {totalPages}
                    </span>
                    <select
                      value={currentPage}
                      onChange={(e) => handlePageChange(parseInt(e.target.value, 10))}
                      className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                      aria-label="Pilih Halaman Langsung"
                    >
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                        <option key={p} value={p} className="bg-[#1c1c21] text-white">
                          Halaman {p} dari {totalPages}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#252629] border border-[#2e3036] text-xs font-bold text-zinc-300 hover:text-white disabled:opacity-30 disabled:pointer-events-none active:scale-95 transition-all flex items-center justify-center gap-1 font-tech"
                    aria-label="Halaman Selanjutnya"
                  >
                    <span>Selanjutnya</span>
                    <ChevronRight className="w-4 h-4 text-[#60a5fa]" />
                  </button>
                </div>

                {/* Desktop View (>= sm): Numbered Pagination with Smart Ellipsis */}
                <div className="hidden sm:flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="px-4 py-2.5 rounded-xl bg-[#252629] border border-[#2e3036] text-xs font-bold text-zinc-300 hover:text-white hover:border-[#3058ae]/60 disabled:opacity-30 disabled:pointer-events-none flex items-center gap-1.5 transition-all font-tech active:scale-95"
                  >
                    <ChevronLeft className="w-4 h-4 text-[#60a5fa]" />
                    <span>Sebelumnya</span>
                  </button>

                  <div className="flex items-center gap-1 px-1">
                    {pageNumbers.map((page, idx) => {
                      if (page === '...') {
                        return (
                          <span
                            key={`ellipsis-${idx}`}
                            className="w-8 text-center text-zinc-600 font-mono text-xs select-none"
                          >
                            ...
                          </span>
                        );
                      }
                      const pageNum = page as number;
                      const isActive = currentPage === pageNum;
                      return (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => handlePageChange(pageNum)}
                          className={`w-9 h-9 rounded-xl text-xs font-mono font-bold transition-all ${
                            isActive
                              ? 'bg-[#3058ae] text-white font-bold shadow-[0_0_12px_rgba(48,88,174,0.5)] scale-105'
                              : 'bg-[#252629] border border-[#2e3036] text-zinc-400 hover:text-white hover:border-zinc-500'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="px-4 py-2.5 rounded-xl bg-[#252629] border border-[#2e3036] text-xs font-bold text-zinc-300 hover:text-white hover:border-[#3058ae]/60 disabled:opacity-30 disabled:pointer-events-none flex items-center gap-1.5 transition-all font-tech active:scale-95"
                  >
                    <span>Selanjutnya</span>
                    <ChevronRight className="w-4 h-4 text-[#60a5fa]" />
                  </button>
                </div>

                {/* Per Batch Size Option (Preserved per user request) */}
                <div className="flex items-center gap-2 bg-[#252629] px-3.5 py-1.5 rounded-xl border border-[#2e3036] shadow-sm">
                  <span className="text-[11px] text-zinc-400 font-mono uppercase tracking-wider">Per Batch:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setPageSize(val);
                      setCurrentPage(1);
                    }}
                    className="bg-transparent border-0 text-[#60a5fa] font-mono text-xs font-bold focus:outline-none cursor-pointer"
                  >
                    <option value="8" className="bg-[#1c1c21] text-white">8 Item</option>
                    <option value="12" className="bg-[#1c1c21] text-white">12 Item</option>
                    <option value="16" className="bg-[#1c1c21] text-white">16 Item</option>
                    <option value="24" className="bg-[#1c1c21] text-white">24 Item</option>
                  </select>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="py-16 text-center metallic-card rounded-2xl max-w-md mx-auto p-8">
            <p className="text-base font-bold text-white">Tidak ada produk ditemukan</p>
            <p className="mt-1 text-xs text-zinc-400">
              Coba ganti kategori atau reset kata kunci pencarian Anda.
            </p>
            <button
              onClick={() => {
                setSelectedTab('ALL');
                setSearchQuery('');
                setOnlyReadyStock(false);
              }}
              className="mt-4 px-4 py-2 rounded-xl bg-white text-black font-bold text-xs"
            >
              Reset Filter
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
