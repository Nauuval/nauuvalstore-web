'use client';

import React, { useState, useEffect } from 'react';
import { X, MessageCircle, Copy, Check, Zap, ShoppingCart, Plus, Minus } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Product, StoreSettings } from '@/types';
import { buildWhatsAppOrderUrl, checkoutAndDeductStock, formatRupiah } from '@/lib/store-service';
import { useCart } from '@/context/CartContext';
import { useCurrency } from '@/context/CurrencyContext';

interface OrderModalProps {
  product: Product | null;
  settings: StoreSettings;
  isOpen: boolean;
  onClose: () => void;
}

export default function OrderModal({ product, settings, isOpen, onClose }: OrderModalProps) {
  const { addToCart } = useCart();
  const { currency, formatPrice, detectedCountry } = useCurrency();
  const [quantity, setQuantity] = useState<number>(1);
  const [copied, setCopied] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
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

  // Reset quantity when modal opens with a product
  useEffect(() => {
    if (isOpen) {
      setQuantity(1);
      setCopied(false);
      setIsCheckingOut(false);
    }
  }, [isOpen, product]);

  if (!isOpen || !product) return null;

  const maxStock = product.stock > 0 ? product.stock : 999;

  const isPromo = Boolean(
    product.is_discount || (product.original_price && product.original_price > product.price)
  );

  const totalPrice = product.price * quantity;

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

  const orderUrl = buildWhatsAppOrderUrl(settings.wa_number, product, {
    quantity,
    paymentRegion: regionLabels[paymentRegion],
    convertedPriceText: convertedTotalText,
  });

  const handleCopy = () => {
    const finalSinglePrice = formatRupiah(product.price);
    const discountText = isPromo && product.original_price
      ? ` (Diskon Promo dari ${formatRupiah(product.original_price)})`
      : '';

    const totalLine = convertedTotalText
      ? `- Total Pembayaran: ${formatRupiah(totalPrice)} (${convertedTotalText})`
      : `- Total Pembayaran: ${formatRupiah(totalPrice)}`;

    const text = [
      `Halo Admin Nauuvalstore, saya ingin order:`,
      ``,
      `*Detail Pesanan:*`,
      `- Layanan / Produk: ${product.name}`,
      `- Kategori: ${product.category}`,
      `- Harga Satuan: ${finalSinglePrice}${discountText}`,
      `- Jumlah Pembelian: ${quantity}x`,
      totalLine,
      `- Metode / Asal Bayar: ${regionLabels[paymentRegion]}`,
      ``,
      `Apakah pesanan ini bisa diproses sekarang? Mohon info kode QR untuk pembayaran. Terima kasih.`,
    ].join('\n');

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/85 backdrop-blur-md"
      />

      {/* Modal Dialog with Spring Pop */}
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.92, y: 20 }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        data-lenis-prevent
        className="relative w-full max-w-lg rounded-2xl bg-[#1c1c21] border border-[#2e3036] shadow-2xl p-6 sm:p-7 z-10 max-h-[90vh] overflow-y-auto"
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-xl text-zinc-400 hover:text-white bg-[#252629] border border-[#2e3036] transition-colors"
          aria-label="Tutup"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-[#252629] border border-[#2e3036] flex items-center justify-center text-[#60a5fa]">
            <MessageCircle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-black text-white uppercase tracking-tight font-mono">
              Format Pemesanan WhatsApp
            </h3>
            <p className="text-xs text-zinc-400">
              Nauuvalstore • {settings.tagline || 'TERMURAH - TERCEPAT - TERPERCAYA'}
            </p>
          </div>
        </div>

        {/* Product Summary Box */}
        <div className="p-4 rounded-xl bg-[#232428] border border-[#2e3036] mb-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-[#1c1c1f] border border-[#2e3036] text-[#60a5fa] font-mono">
                  {product.category}
                </span>
                {isPromo && (
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-[#3058ae] text-white font-tech flex items-center gap-1">
                    <Zap className="w-3 h-3 fill-white text-white" />
                    <span>PROMO</span>
                  </span>
                )}
              </div>
              <h4 className="font-bold text-white text-base">
                {product.name}
              </h4>
            </div>

            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 border font-mono ${
                product.stock > 0
                  ? 'bg-[#1c1c1f] text-[#60a5fa] border-[#2e3036]'
                  : 'bg-rose-500/20 text-rose-300 border-rose-500/50 uppercase'
              }`}
            >
              {product.stock > 0 ? `Stok: ${product.stock}` : 'Stok Habis'}
            </span>
          </div>

          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#60a5fa] font-price tracking-tight">
              {formatRupiah(product.price)}
            </span>
            {isPromo && product.original_price && (
              <span className="text-xs text-zinc-500 line-through font-mono">
                {formatRupiah(product.original_price)}
              </span>
            )}
            <span className="text-[11px] text-zinc-400 font-mono">/ item</span>
          </div>
        </div>

        {/* Form: Jumlah Pembelian (Qty Selector) */}
        <div className="space-y-4 mb-6 text-xs">
          <div>
            <label className="block font-bold text-zinc-300 mb-2 uppercase flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <ShoppingCart className="w-3.5 h-3.5 text-[#60a5fa]" />
                <span>Jumlah Pembelian:</span>
              </span>
              <span className="text-[11px] text-zinc-400 font-mono font-normal">
                {product.stock > 0 ? `Tersedia ${product.stock} stok` : 'Pre-order ready'}
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-3">
              {/* Stepper Input */}
              <div className="flex items-center bg-[#1c1c1f] border border-[#2e3036] rounded-xl p-1 shadow-inner">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  className="w-9 h-9 rounded-lg bg-[#252629] hover:bg-[#2e3036] disabled:opacity-30 disabled:pointer-events-none text-white font-bold flex items-center justify-center transition-colors active:scale-95"
                  aria-label="Kurangi jumlah"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="number"
                  min="1"
                  max={product.stock > 0 ? product.stock : undefined}
                  value={quantity}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10) || 1;
                    setQuantity(Math.min(maxStock, Math.max(1, parsed)));
                  }}
                  className="w-16 text-center bg-transparent text-[#60a5fa] font-price font-bold text-lg focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                  disabled={product.stock > 0 && quantity >= maxStock}
                  className="w-9 h-9 rounded-lg bg-[#252629] hover:bg-[#2e3036] disabled:opacity-30 disabled:pointer-events-none text-white font-bold flex items-center justify-center transition-colors active:scale-95"
                  aria-label="Tambah jumlah"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {[1, 2, 3, 5, 10].map((num) => {
                  const exceedsStock = product.stock > 0 && num > product.stock;
                  return (
                    <button
                      key={num}
                      type="button"
                      disabled={exceedsStock}
                      onClick={() => setQuantity(Math.min(num, maxStock))}
                      className={`px-3 py-2 rounded-xl font-tech text-xs font-bold transition-all disabled:opacity-30 disabled:pointer-events-none ${
                        quantity === num
                          ? 'bg-[#3058ae] text-white shadow-md shadow-[#3058ae]/30'
                          : 'bg-[#252629] border border-[#2e3036] text-zinc-300 hover:text-white hover:border-[#3058ae]/50'
                      }`}
                    >
                      {num}x
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Asal Negara & Metode Bayar */}
          <div>
            <label className="block font-bold text-zinc-300 mb-2 uppercase flex items-center justify-between">
              <span>Metode Bayar / Asal Negara:</span>
              <span className="text-[10px] text-[#60a5fa] font-mono">Cross-Border QR Ready</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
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
                  <span className="block text-[10px] text-zinc-400">QRIS / Bank / E-Wallet</span>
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
                  <span className="block text-[10px] text-zinc-400">DuitNow QR / TNG</span>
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
                  <span className="block text-[10px] text-zinc-400">NETS QR / DBS PayLah</span>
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
                  <span className="block text-[10px] text-zinc-400">PromptPay QR</span>
                </div>
              </button>
            </div>
          </div>

          {/* Subtotal & Total Pembayaran Box */}
          <div className="p-4 rounded-xl bg-[#232428] border border-[#2e3036] flex items-center justify-between">
            <div>
              <span className="text-[10px] text-zinc-400 uppercase font-mono block">
                Total Pembayaran:
              </span>
              <span className="text-xs text-zinc-500 font-mono mt-0.5 block">
                {quantity}x @ {formatPrice(product.price)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-2xl sm:text-3xl font-bold text-[#60a5fa] font-price block tracking-tight drop-shadow-[0_0_12px_rgba(48,88,174,0.4)]">
                {formatPrice(totalPrice)}
              </span>
              {convertedTotalText && (
                <span className="text-[11px] text-zinc-400 font-mono block mt-0.5">
                  ({formatRupiah(totalPrice)})
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row items-center gap-2.5">
            <a
              href={orderUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={async (e) => {
                if (isCheckingOut) {
                  e.preventDefault();
                  return;
                }
                setIsCheckingOut(true);
                try {
                  await checkoutAndDeductStock([{ productId: product.id, quantity }]);
                } finally {
                  setIsCheckingOut(false);
                  onClose();
                }
              }}
              className={`w-full sm:flex-1 py-3 px-4 rounded-xl bg-[#3058ae] text-white hover:bg-[#2563eb] font-bold font-tech text-xs sm:text-sm text-center flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(48,88,174,0.35)] transition-all active:scale-[0.98] uppercase tracking-wide ${
                isCheckingOut ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              <MessageCircle className="w-4 h-4 text-white" />
              <span>{isCheckingOut ? 'Memproses Stok...' : 'Kirim Pesanan ke WhatsApp'}</span>
            </a>

            <button
              onClick={() => {
                if (product) {
                  addToCart(product, quantity);
                  onClose();
                }
              }}
              type="button"
              className="w-full sm:w-auto py-3 px-4 rounded-xl bg-[#252629] hover:bg-[#2e3036] border border-[#2e3036] text-[#60a5fa] text-xs font-bold flex items-center justify-center gap-1.5 transition-all font-tech"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>+ Keranjang ({quantity}x)</span>
            </button>
          </div>

          <div className="text-center pt-1">
            <button
              onClick={handleCopy}
              type="button"
              className="text-zinc-400 hover:text-white text-[11px] font-mono inline-flex items-center gap-1 transition-colors underline underline-offset-4"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-[#60a5fa]" />
                  <span className="text-[#60a5fa]">Teks format berhasil tersalin ke clipboard!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Salin format teks pemesanan saja</span>
                </>
              )}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
