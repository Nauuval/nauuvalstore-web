'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { AnimatePresence } from 'motion/react';
import Navbar from '@/components/Navbar';
import AnnouncementBar from '@/components/AnnouncementBar';
import Hero from '@/components/Hero';
import WhatsAppHub from '@/components/WhatsAppHub';
import Catalog from '@/components/Catalog';
import TransactionProofSection from '@/components/TransactionProofSection';
import HowToOrder from '@/components/HowToOrder';
import WhyUs from '@/components/WhyUs';
import FaqSection from '@/components/FaqSection';
import Footer from '@/components/Footer';
import FloatingWhatsApp from '@/components/FloatingWhatsApp';
import OrderModal from '@/components/OrderModal';
import CartDrawer from '@/components/CartDrawer';
import GsapScrollEffects from '@/components/GsapScrollEffects';
import { Product, StoreSettings, TransactionProof } from '@/types';
import {
  getProducts,
  getLocalProducts,
  getStoreSettings,
  getTransactionProofs,
  subscribeToProducts,
  subscribeToStoreSettings,
  isActivePromoProduct,
  isVisibleOnStorefront,
} from '@/lib/store-service';
import { recordVisit } from '@/lib/analytics-service';
import { isSupabaseConfigured } from '@/lib/supabase';
import { INITIAL_PRODUCTS, INITIAL_SETTINGS, INITIAL_TRANSACTIONS } from '@/lib/mock-data';

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [settings, setSettings] = useState<StoreSettings>(INITIAL_SETTINGS);
  const [transactions, setTransactions] = useState<TransactionProof[]>(INITIAL_TRANSACTIONS);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isRealtimeActive, setIsRealtimeActive] = useState(false);

  useEffect(() => {
    let isMounted = true;

    // Fast local storage cache read so the screen renders the saved product immediately
    const cachedProducts = getLocalProducts();
    if (cachedProducts && cachedProducts.length > 0) {
      setProducts(cachedProducts);
    }

    // 1. Record visitor analytics (daily, weekly, monthly tracking)
    recordVisit('/');

    // 2. Fetch initial products, settings & transaction proofs
    async function loadData() {
      try {
        const [prodList, storeConfig, proofList] = await Promise.all([
          getProducts(),
          getStoreSettings(),
          getTransactionProofs(),
        ]);
        if (isMounted) {
          if (prodList) setProducts(prodList);
          if (storeConfig) setSettings(storeConfig);
          if (proofList) setTransactions(proofList);
          setIsRealtimeActive(isSupabaseConfigured());
        }
      } catch (err) {
        console.error('Failed to load store data:', err);
      }
    }

    loadData();

    // 3. Subscribe to real-time product & store settings changes
    const unsubscribeProducts = subscribeToProducts((updatedProducts) => {
      if (isMounted && updatedProducts) {
        setProducts(updatedProducts);
      }
    });

    const unsubscribeSettings = subscribeToStoreSettings((updatedSettings) => {
      if (isMounted && updatedSettings) {
        setSettings(updatedSettings);
      }
    });

    return () => {
      isMounted = false;
      unsubscribeProducts();
      unsubscribeSettings();
    };
  }, []);

  // Filter visible & active promo products count (promo stok habis otomatis tidak dihitung)
  const { visibleProductCount, promoCount } = useMemo(() => {
    const list = products && products.length > 0 ? products : INITIAL_PRODUCTS;
    return {
      visibleProductCount: list.filter((p) => isVisibleOnStorefront(p)).length,
      promoCount: list.filter((p) => isActivePromoProduct(p)).length,
    };
  }, [products]);

  // Overall Testimonial Rating Statistics (exact sync with live transactions)
  const { averageRating, totalReviews } = useMemo(() => {
    if (!transactions || transactions.length === 0) {
      return { averageRating: 0, totalReviews: 0 };
    }
    const sum = transactions.reduce((acc, t) => acc + (t.rating || 5), 0);
    const avg = parseFloat((sum / transactions.length).toFixed(1));
    return { averageRating: avg, totalReviews: transactions.length };
  }, [transactions]);

  const handleOrderProduct = (product: Product) => {
    setSelectedProduct(product);
    setIsModalOpen(true);
  };

  // Always pass the latest live product (with updated stock) to OrderModal
  const liveSelectedProduct = useMemo(() => {
    if (!selectedProduct) return null;
    return products.find((p) => p.id === selectedProduct.id) || selectedProduct;
  }, [products, selectedProduct]);

  const scrollToCatalog = () => {
    const el = document.getElementById('catalog');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <main className="min-h-screen flex flex-col bg-[#08090d] text-zinc-100 relative overflow-hidden">
      {/* GSAP & ScrollTrigger Animations Controller */}
      <GsapScrollEffects />

      {/* Top Announcement Bar */}
      <AnnouncementBar
        text={settings.announcement}
        onExploreClick={scrollToCatalog}
      />

      {/* Navigation */}
      <Navbar settings={settings} />

      {/* Hero Section with Rating Pill & Cinematic Singularity Background */}
      <Hero
        settings={settings}
        totalProducts={visibleProductCount}
        promoCount={promoCount}
        totalTransactions={transactions.length + 1240}
        averageRating={averageRating}
        totalReviews={totalReviews}
      />

      {/* Bukti Transaksi Sukses & Testimoni Section (DIPINDAHKAN KE ATAS AGAR DILIHAT TERLEBIH DAHULU) */}
      <TransactionProofSection
        transactions={transactions}
        onTransactionsUpdate={(updated) => setTransactions(updated)}
      />

      {/* Pusat Komunikasi Resmi (WhatsApp Hub) - Placed near top, clean & non-overlapping */}
      <WhatsAppHub settings={settings} />

      {/* Unified Catalog with Neon Lime Promo Outline and Radar Blip Stock */}
      <Catalog
        products={products}
        onOrderProduct={handleOrderProduct}
        isRealtimeActive={isRealtimeActive}
      />

      {/* How To Order */}
      <HowToOrder />

      {/* Why Us Guarantees */}
      <WhyUs />

      {/* Pusat Bantuan & FAQ Interaktif */}
      <FaqSection />

      {/* Footer */}
      <Footer settings={settings} />

      {/* Floating WhatsApp Action Button */}
      <FloatingWhatsApp settings={settings} />

      {/* Order Modal with Roblox Username & WhatsApp forwarder */}
      <AnimatePresence>
        {isModalOpen && (
          <OrderModal
            product={liveSelectedProduct}
            settings={settings}
            isOpen={isModalOpen}
            onClose={() => {
              setIsModalOpen(false);
              setSelectedProduct(null);
            }}
          />
        )}
      </AnimatePresence>

      {/* Multi-item Shopping Cart Drawer */}
      <CartDrawer settings={settings} />
    </main>
  );
}
