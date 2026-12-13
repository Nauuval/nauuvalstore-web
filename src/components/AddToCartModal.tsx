'use client';

import React, { useState, useEffect } from 'react';
import { X, ShoppingCart, Plus, Minus, Check, Zap } from 'lucide-react';
import { Product } from '@/types';
import { formatRupiah } from '@/lib/store-service';

interface AddToCartModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (product: Product, quantity: number) => void;
}

export default function AddToCartModal({
  product,
  isOpen,
  onClose,
  onConfirm,
}: AddToCartModalProps) {
  const [quantity, setQuantity] = useState<number>(1);

  // Reset quantity whenever a new product is selected
  useEffect(() => {
    if (isOpen) {
      setQuantity(1);
    }
  }, [isOpen, product]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !product) return null;

  const isPromo = Boolean(
    product.is_discount || (product.original_price && product.original_price > product.price)
  );
  const isOutOfStock = product.stock <= 0;
  const maxStock = Math.max(1, product.stock);
  const totalPrice = product.price * quantity;

  const handleIncrement = () => {
    setQuantity((prev) => (prev < maxStock ? prev + 1 : prev));
  };

  const handleDecrement = () => {
    setQuantity((prev) => (prev > 1 ? prev - 1 : 1));
  };

  const handlePreset = (num: number) => {
    const val = Math.min(num, maxStock);
    setQuantity(Math.max(1, val));
  };

  const handleConfirm = () => {
    onConfirm(product, quantity);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/80 backdrop-blur-md transition-opacity animate-in fade-in duration-200"
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-md rounded-2xl bg-[#1c1c21] border border-[#2e3036] shadow-[0_15px_50px_rgba(0,0,0,0.9),0_0_30px_rgba(48,88,174,0.25)] p-5 sm:p-6 text-zinc-100 animate-in zoom-in-95 duration-200 overflow-hidden">
        {/* Top subtle royal blue gradient line */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#3058ae] to-transparent opacity-90" />

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#2e3036] mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#252629] border border-[#2e3036] text-[#60a5fa] flex items-center justify-center shrink-0">
              <ShoppingCart className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-white text-sm uppercase tracking-wide font-tech">
                Tambah ke Keranjang
              </h3>
              <p className="text-[11px] text-zinc-400 font-mono">
                Tentukan jumlah item yang ingin dipesan
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white bg-[#252629] border border-[#2e3036] transition-colors"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Product Information Card */}
        <div className="p-3.5 rounded-xl bg-[#232428] border border-[#2e3036] mb-4">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#1c1c1f] border border-[#2e3036] text-[#60a5fa] font-mono">
              {product.category}
            </span>
            {isPromo && (
              <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#3058ae] text-white font-tech flex items-center gap-1">
                <Zap className="w-3 h-3 fill-white text-white" />
                <span>PROMO</span>
              </span>
            )}
            <span
              className={`text-[10px] font-mono ml-auto ${
                isOutOfStock
                  ? 'px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/50 text-rose-300 font-bold uppercase'
                  : 'text-zinc-400'
              }`}
            >
              {product.stock > 0 ? `Ready: ${product.stock}` : 'Stok Habis'}
            </span>
          </div>

          <h4 className="font-bold text-white text-sm sm:text-base leading-snug">
            {product.name}
          </h4>

          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-bold text-[#60a5fa] font-price">
              {formatRupiah(product.price)}
            </span>
            {isPromo && product.original_price && (
              <span className="text-xs text-zinc-500 line-through font-mono">
                {formatRupiah(product.original_price)}
              </span>
            )}
            <span className="text-[10px] text-zinc-400 font-mono">/ item</span>
          </div>
        </div>

        {/* Quantity Controls */}
        <div className="space-y-3 mb-5">
          <label className="block text-xs font-bold text-zinc-300 uppercase font-mono flex items-center justify-between">
            <span>Jumlah Pembelian:</span>
            <span className="text-[11px] text-zinc-400 font-mono font-normal">
              Maksimal {maxStock} item
            </span>
          </label>

          {/* Stepper Input */}
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-[#1c1c1f] border border-[#2e3036] rounded-xl p-1">
              <button
                type="button"
                onClick={handleDecrement}
                disabled={quantity <= 1}
                className="w-10 h-10 rounded-lg bg-[#252629] hover:bg-[#2e3036] disabled:opacity-30 disabled:pointer-events-none text-white font-bold flex items-center justify-center transition-colors active:scale-95"
                aria-label="Kurangi jumlah"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                type="number"
                min="1"
                max={maxStock}
                value={quantity}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (isNaN(val)) setQuantity(1);
                  else setQuantity(Math.min(maxStock, Math.max(1, val)));
                }}
                className="w-16 text-center bg-transparent text-[#60a5fa] font-price font-bold text-lg focus:outline-none"
              />
              <button
                type="button"
                onClick={handleIncrement}
                disabled={quantity >= maxStock}
                className="w-10 h-10 rounded-lg bg-[#252629] hover:bg-[#2e3036] disabled:opacity-30 disabled:pointer-events-none text-white font-bold flex items-center justify-center transition-colors active:scale-95"
                aria-label="Tambah jumlah"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Presets */}
            <div className="flex items-center gap-1.5 flex-wrap flex-1">
              {[1, 2, 3, 5, 10].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => handlePreset(num)}
                  disabled={num > maxStock}
                  className={`px-3 py-2 rounded-xl font-tech text-xs font-bold transition-all disabled:opacity-30 ${
                    quantity === num
                      ? 'bg-[#3058ae] text-white shadow-md shadow-[#3058ae]/30 scale-105'
                      : 'bg-[#252629] border border-[#2e3036] text-zinc-300 hover:text-white hover:border-[#3058ae]/50'
                  }`}
                >
                  {num}x
                </button>
              ))}
            </div>
          </div>

          {/* Subtotal Calculation */}
          <div className="p-3 rounded-xl bg-[#232428] border border-[#2e3036] flex items-center justify-between">
            <div>
              <span className="text-[10px] text-zinc-400 uppercase font-mono block">
                Subtotal Produk:
              </span>
              <span className="text-xs text-zinc-400 font-mono mt-0.5 block">
                {quantity}x @ {formatRupiah(product.price)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-xl sm:text-2xl font-bold text-[#60a5fa] font-price block tracking-tight drop-shadow-[0_0_10px_rgba(48,88,174,0.4)]">
                {formatRupiah(totalPrice)}
              </span>
            </div>
          </div>
        </div>

        {/* Modal Action Buttons */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 px-4 rounded-xl bg-[#252629] hover:bg-[#2e3036] border border-[#2e3036] text-zinc-300 hover:text-white font-tech text-xs font-bold transition-colors uppercase tracking-wider"
          >
            Batal
          </button>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleConfirm}
            className="flex-[2] py-3 px-4 rounded-xl bg-[#3058ae] text-white hover:bg-[#2563eb] disabled:bg-rose-500/15 disabled:text-rose-300 disabled:border disabled:border-rose-500/50 disabled:shadow-none disabled:cursor-not-allowed font-bold font-tech text-xs sm:text-sm text-center flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(48,88,174,0.35)] transition-all active:scale-[0.98] uppercase tracking-wider"
          >
            <ShoppingCart className={`w-4 h-4 ${isOutOfStock ? 'text-rose-400' : 'text-white'}`} />
            <span>{isOutOfStock ? 'Stok Habis' : `Masukkan (${quantity} Item)`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
