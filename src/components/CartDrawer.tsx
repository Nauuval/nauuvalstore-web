'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  MessageCircle,
  Copy,
  Check,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useCart } from '@/context/CartContext';
import { useCurrency } from '@/context/CurrencyContext';
import { StoreSettings } from '@/types';
import { formatRupiah, buildWhatsAppCartOrderUrl, checkoutAndDeductStock } from '@/lib/store-service';

interface CartDrawerProps {
  settings: StoreSettings;
}

export default function CartDrawer({ settings }: CartDrawerProps) {
  const {
    cart,
    isCartOpen,
    closeCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    totalItems,
    totalPrice,
  } = useCart();

  const [copied, setCopied] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [orderId, setOrderId] = useState<string>('');
  const { currency, formatPrice, detectedCountry } = useCurrency();
  const [paymentRegion, setPaymentRegion] = useState<'ID' | 'MY' | 'SG' | 'TH'>(
    detectedCountry === 'MY' || currency === 'MYR'
      ? 'MY'
      : detectedCountry === 'SG' || currency === 'SGD'
      ? 'SG'
      : detectedCountry === 'TH'
      ? 'TH'
      : 'ID'
  );

  // Sync region if currency or detected country changes
  useEffect(() => {
    if (detectedCountry === 'MY' || currency === 'MYR') setPaymentRegion('MY');
    else if (detectedCountry === 'SG' || currency === 'SGD') setPaymentRegion('SG');
    else if (detectedCountry === 'TH') setPaymentRegion('TH');
  }, [currency, detectedCountry]);

  // Generate order id on client only (prevent SSR hydration mismatch)
  useEffect(() => {
    const randomCode = Math.floor(100000 + Math.random() * 900000);
    setOrderId(`NVL-${randomCode}`);
  }, [cart.length]);

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isCartOpen) {
        closeCart();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCartOpen, closeCart]);

  // Lock body scroll when cart is open
  useEffect(() => {
    if (isCartOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isCartOpen]);

  const regionLabels = {
    ID: 'Indonesia (QRIS / Bank / E-Wallet)',
    MY: 'Malaysia (Cross-Border QR DuitNow / Maybank / TNG)',
    SG: 'Singapore (Cross-Border QR NETS / DBS / PayNow)',
    TH: 'Thailand (Cross-Border QR PromptPay)',
  };

  const convertedTotalText =
    paymentRegion === 'MY' || currency === 'MYR'
      ? `Estimasi: ± ${formatPrice(totalPrice, 'MYR')}`
      : paymentRegion === 'SG' || currency === 'SGD'
      ? `Estimasi: ± ${formatPrice(totalPrice, 'SGD')}`
      : undefined;

  const checkoutUrl = buildWhatsAppCartOrderUrl(settings.wa_number, cart, orderId, {
    paymentRegion: regionLabels[paymentRegion],
    convertedTotalText,
  });

  const handleCopyOrder = () => {
    const currentOrderId = orderId || `NVL-${Math.floor(100000 + Math.random() * 900000)}`;
    const itemsListText = cart
      .map((item, index) => {
        const subtotal = item.product.price * item.quantity;
        return `${index + 1}. *${item.product.name}*\n   • Kategori: ${item.product.category}\n   • Jumlah: ${item.quantity}x @ ${formatPrice(item.product.price)}\n   • Subtotal: ${formatPrice(subtotal)}`;
      })
      .join('\n\n');

    const totalLine = convertedTotalText
      ? `💰 *TOTAL PEMBAYARAN: ${formatRupiah(totalPrice)} (${convertedTotalText})*`
      : `💰 *TOTAL PEMBAYARAN: ${formatRupiah(totalPrice)}*`;

    const text = [
      `Halo Admin Nauuvalstore, saya ingin checkout pesanan dari Keranjang Belanja:`,
      ``,
      `🔖 *KODE PESANAN:* #${currentOrderId}`,
      `🌐 *ASAL NEGARA & PEMBAYARAN:* ${regionLabels[paymentRegion]}`,
      ``,
      `📋 *DAFTAR ITEM PESANAN:*`,
      itemsListText,
      ``,
      totalLine,
      ``,
      `Mohon info ketersediaan antrean dan instruksi pembayaran via QRIS / Cross-Border QR (DuitNow/NETS/PromptPay). Terima kasih!`,
    ].join('\n');

    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <AnimatePresence>
      {isCartOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCart}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 350 }}
              data-lenis-prevent
              className="w-screen max-w-md bg-[#1c1c21] border-l border-[#2e3036] shadow-2xl flex flex-col relative text-zinc-100"
            >
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-[#2e3036] flex items-center justify-between bg-[#1c1c21]">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#252629] border border-[#2e3036] text-[#60a5fa] flex items-center justify-center shrink-0">
                <ShoppingCart className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-white text-sm sm:text-base font-mono uppercase tracking-wide flex items-center gap-2">
                  <span>Keranjang Pesanan</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#3058ae] text-white font-bold font-price shadow-sm shadow-[#3058ae]/50">
                    {totalItems}
                  </span>
                </h3>
                <p className="text-[11px] text-zinc-400 font-mono">
                  Multi-item checkout via WhatsApp
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {cart.length > 0 && (
                <button
                  onClick={clearCart}
                  className="w-10 h-10 flex items-center justify-center rounded-xl text-zinc-400 hover:text-rose-400 hover:bg-rose-950/40 border border-transparent hover:border-rose-900 transition-colors cursor-pointer"
                  title="Kosongkan Keranjang"
                  aria-label="Kosongkan Keranjang"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={closeCart}
                className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-900 border border-zinc-800 transition-colors cursor-pointer"
                aria-label="Tutup Keranjang"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Cart Item List */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-zinc-400">
                <div className="w-16 h-16 rounded-2xl bg-[#252629] border border-[#2e3036] text-[#60a5fa] flex items-center justify-center mb-4">
                  <ShoppingCart className="w-8 h-8 opacity-70" />
                </div>
                <h4 className="text-white font-bold text-base mb-1 font-mono">
                  Keranjang Anda Masih Kosong
                </h4>
                <p className="text-xs text-zinc-400 max-w-xs mb-6 leading-relaxed">
                  Pilih layanan joki, buah fisik, atau koin di katalog, lalu klik tombol <b>+ Keranjang</b> untuk memesan beberapa item sekaligus.
                </p>
                <button
                  onClick={closeCart}
                  className="px-5 py-2.5 rounded-xl bg-[#3058ae] text-white hover:bg-[#2563eb] font-bold text-xs uppercase tracking-wider font-tech flex items-center gap-2 transition-all shadow-md shadow-[#3058ae]/25"
                >
                  <span>Mulai Belanja</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              cart.map((item) => {
                const subtotal = item.product.price * item.quantity;
                const isOutOfStock = item.product.stock <= 0;

                return (
                  <div
                    key={item.product.id}
                    className="p-3.5 rounded-xl bg-[#232428] border border-[#2e3036] hover:border-[#3058ae]/50 transition-all flex flex-col gap-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#1c1c1f] border border-[#2e3036] text-[#60a5fa] font-mono">
                          {item.product.category}
                        </span>
                        <h5 className="font-bold text-white text-xs sm:text-sm mt-1 leading-snug">
                          {item.product.name}
                        </h5>
                      </div>

                      <button
                        onClick={() => removeFromCart(item.product.id)}
                        className="text-zinc-500 hover:text-rose-400 p-1 rounded-lg hover:bg-zinc-900 transition-colors shrink-0"
                        title="Hapus dari keranjang"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-[#2e3036]">
                      {/* Price per unit */}
                      <div>
                        <span className="text-xs font-bold text-zinc-300 font-price">
                          {formatRupiah(item.product.price)}
                        </span>
                        <span className="text-[10px] text-zinc-500 font-mono ml-1">/ item</span>
                      </div>

                      {/* Quantity Stepper */}
                      <div className="flex items-center gap-1.5 bg-[#1c1c1f] border border-[#2e3036] rounded-lg p-0.5">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                          className="w-6 h-6 rounded bg-[#252629] hover:bg-[#2e3036] text-zinc-300 hover:text-white flex items-center justify-center transition-colors"
                          aria-label="Kurang satu"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-8 text-center text-xs font-bold font-price text-[#60a5fa]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                          disabled={item.product.stock > 0 && item.quantity >= item.product.stock}
                          className="w-6 h-6 rounded bg-[#252629] hover:bg-[#2e3036] disabled:opacity-30 disabled:pointer-events-none text-zinc-300 hover:text-white flex items-center justify-center transition-colors"
                          aria-label="Tambah satu"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Subtotal */}
                      <div className="text-right">
                        <span className="text-xs font-bold text-[#60a5fa] font-price">
                          {formatRupiah(subtotal)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Checkout Footer */}
          {cart.length > 0 && (
            <div className="p-4 sm:p-5 border-t border-[#2e3036] bg-[#1c1c21] pb-safe space-y-3.5">
              {/* Regional Payment Selection */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] text-zinc-400 font-mono">
                  <span className="uppercase">Asal Negara &amp; Metode Bayar:</span>
                  <span className="text-[#60a5fa] font-semibold">Cross-Border QR Ready</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPaymentRegion('ID')}
                    className={`p-2 rounded-xl border text-left flex items-center gap-2 transition-colors cursor-pointer ${
                      paymentRegion === 'ID'
                        ? 'border-[#3058ae] bg-[#3058ae]/20 text-white font-bold'
                        : 'border-[#2e3036] bg-[#232428] text-zinc-300 hover:text-white'
                    }`}
                  >
                    <span className="text-base">🇮🇩</span>
                    <div className="truncate">
                      <span className="block text-xs font-bold leading-tight">Indonesia</span>
                      <span className="block text-[10px] text-zinc-400 truncate">QRIS / Bank / E-Wallet</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentRegion('MY')}
                    className={`p-2 rounded-xl border text-left flex items-center gap-2 transition-colors cursor-pointer ${
                      paymentRegion === 'MY'
                        ? 'border-[#3058ae] bg-[#3058ae]/20 text-white font-bold'
                        : 'border-[#2e3036] bg-[#232428] text-zinc-300 hover:text-white'
                    }`}
                  >
                    <span className="text-base">🇲🇾</span>
                    <div className="truncate">
                      <span className="block text-xs font-bold leading-tight">Malaysia</span>
                      <span className="block text-[10px] text-zinc-400 truncate">DuitNow QR / TNG</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentRegion('SG')}
                    className={`p-2 rounded-xl border text-left flex items-center gap-2 transition-colors cursor-pointer ${
                      paymentRegion === 'SG'
                        ? 'border-[#3058ae] bg-[#3058ae]/20 text-white font-bold'
                        : 'border-[#2e3036] bg-[#232428] text-zinc-300 hover:text-white'
                    }`}
                  >
                    <span className="text-base">🇸🇬</span>
                    <div className="truncate">
                      <span className="block text-xs font-bold leading-tight">Singapore</span>
                      <span className="block text-[10px] text-zinc-400 truncate">NETS / DBS PayLah</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentRegion('TH')}
                    className={`p-2 rounded-xl border text-left flex items-center gap-2 transition-colors cursor-pointer ${
                      paymentRegion === 'TH'
                        ? 'border-[#3058ae] bg-[#3058ae]/20 text-white font-bold'
                        : 'border-[#2e3036] bg-[#232428] text-zinc-300 hover:text-white'
                    }`}
                  >
                    <span className="text-base">🇹🇭</span>
                    <div className="truncate">
                      <span className="block text-xs font-bold leading-tight">Thailand</span>
                      <span className="block text-[10px] text-zinc-400 truncate">PromptPay QR</span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Total Summary */}
              <div className="p-3.5 rounded-xl bg-[#232428] border border-[#2e3036] flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-zinc-400 uppercase font-mono block">
                    Total Pembayaran:
                  </span>
                  <span className="text-xs text-zinc-400 font-mono mt-0.5 block">
                    {totalItems} item dalam keranjang
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-xl sm:text-2xl font-bold text-[#60a5fa] font-price block tracking-tight drop-shadow-[0_0_12px_rgba(48,88,174,0.4)]">
                    {formatPrice(totalPrice)}
                  </span>
                  {convertedTotalText && (
                    <span className="text-[11px] text-zinc-400 font-mono block mt-0.5">
                      ({formatRupiah(totalPrice)})
                    </span>
                  )}
                </div>
              </div>

              {/* Checkout Action Buttons */}
              <div className="flex flex-col gap-2">
                <a
                  href={checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={async (e) => {
                    if (isCheckingOut || cart.length === 0) {
                      e.preventDefault();
                      return;
                    }
                    setIsCheckingOut(true);
                    const itemsToDeduct = cart.map((item) => ({
                      productId: item.product.id,
                      quantity: item.quantity,
                    }));
                    try {
                      await checkoutAndDeductStock(itemsToDeduct);
                      clearCart();
                    } finally {
                      setIsCheckingOut(false);
                      closeCart();
                    }
                  }}
                  className={`w-full py-3 px-4 rounded-xl bg-[#3058ae] text-white hover:bg-[#2563eb] font-bold font-tech text-xs sm:text-sm text-center flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(48,88,174,0.35)] transition-all active:scale-[0.98] uppercase tracking-wider cursor-pointer ${
                    isCheckingOut ? 'opacity-60 pointer-events-none' : ''
                  }`}
                >
                  <MessageCircle className="w-4 h-4 text-white" />
                  <span>{isCheckingOut ? 'Memproses Stok...' : 'Kirim Pesanan ke WhatsApp'}</span>
                </a>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopyOrder}
                    type="button"
                    className="flex-1 py-2 px-3 rounded-xl bg-[#252629] hover:bg-[#2e3036] border border-[#2e3036] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all font-tech cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#60a5fa]" />
                        <span className="text-[#60a5fa]">Format Tersalin!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin Format Order</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={closeCart}
                    type="button"
                    className="py-2 px-3 rounded-xl text-zinc-400 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Lanjut Belanja
                  </button>
                </div>
              </div>

              {/* Security Guarantee Badge */}
              <div className="flex items-center justify-center gap-1.5 text-[10px] text-zinc-500 font-mono pt-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#60a5fa]" />
                <span>100% Anti Hackback • Transaksi Langsung dengan Admin Resmi</span>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  )}
</AnimatePresence>
  );
}
