'use client';

import React from 'react';
import { Flame, ArrowRight, ShoppingCart, Ban } from 'lucide-react';
import { motion } from 'motion/react';
import { Product } from '@/types';
import { formatRupiah } from '@/lib/store-service';
import { useCart } from '@/context/CartContext';
import { useCurrency } from '@/context/CurrencyContext';

interface ProductCardProps {
  product: Product;
  onOrder: (product: Product) => void;
}

export default function ProductCard({ product, onOrder }: ProductCardProps) {
  const { promptAddToCart } = useCart();
  const { formatPrice, formatDualPrice } = useCurrency();
  const isOutOfStock = product.stock <= 0;
  const isLowStock = product.stock > 0 && product.stock <= 3;

  const isPromo = Boolean(
    product.is_discount || (product.original_price && product.original_price > product.price)
  );

  const discountPercent =
    product.original_price && product.original_price > product.price
      ? Math.round(((product.original_price - product.price) / product.original_price) * 100)
      : null;

  const savingsAmount =
    product.original_price && product.original_price > product.price
      ? product.original_price - product.price
      : 0;

  return (
    <motion.div
      whileHover={
        isOutOfStock
          ? undefined
          : { y: -6, scale: 1.015, transition: { type: 'spring', stiffness: 350, damping: 22 } }
      }
      whileTap={isOutOfStock ? undefined : { scale: 0.985 }}
      className={`metallic-card rounded-xl sm:rounded-2xl p-3 sm:p-5 flex flex-col justify-between group relative transition-colors duration-300 overflow-hidden ${
        isOutOfStock
          ? 'border-rose-500/40 bg-rose-950/[0.08] opacity-90'
          : isPromo
          ? 'promo-lime-border shadow-[0_0_20px_rgba(48,88,174,0.35)] hover:shadow-[0_12px_35px_-5px_rgba(48,88,174,0.3)]'
          : 'hover:shadow-[0_12px_35px_-5px_rgba(48,88,174,0.3)]'
      }`}
    >
      <div>
        {/* Top Meta Bar (Category + Badges) */}
        <div className="flex items-start justify-between gap-1.5 sm:gap-2 mb-2 sm:mb-3">
          <span className="text-[8px] sm:text-[10px] font-black uppercase tracking-wider px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg bg-[#1c1c1f] border border-[#2e3036] text-[#60a5fa] font-mono truncate max-w-[90px] sm:max-w-none">
            {product.category}
          </span>

          <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap justify-end">
            {/* Eye-Catching Royal Blue Promo Badge */}
            {isPromo && !isOutOfStock && (
              <span className="promo-lime-badge px-1.5 sm:px-2.5 py-0.5 rounded text-[8px] sm:text-[11px] font-tech font-bold uppercase tracking-wide flex items-center gap-0.5 sm:gap-1">
                <Flame className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 fill-white text-white shrink-0" />
                <span>{discountPercent ? `-${discountPercent}%` : 'PROMO'}</span>
              </span>
            )}

            {/* Radar / Sonar Blip Stock Tag */}
            <span
              className={`px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded text-[8px] sm:text-[10px] font-bold border font-mono flex items-center gap-1 sm:gap-1.5 ${
                isOutOfStock
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/60 shadow-[0_0_12px_rgba(244,63,94,0.28)] uppercase tracking-wide'
                  : isLowStock
                  ? 'bg-amber-950/80 text-amber-300 border-amber-600/70'
                  : 'bg-[#1c1c1f] text-[#60a5fa] border-[#2e3036]'
              }`}
            >
              {/* Radar Sonar Blip Animation */}
              {!isOutOfStock ? (
                <span className="relative flex h-1.5 w-1.5 sm:h-2 sm:w-2 shrink-0">
                  <span
                    className={`animate-radar-blip absolute inline-flex h-full w-full rounded-full opacity-75 ${
                      isLowStock ? 'bg-amber-400' : 'bg-[#3058ae]'
                    }`}
                  />
                  <span
                    className={`relative inline-flex rounded-full h-1.5 w-1.5 sm:h-2 sm:w-2 ${
                      isLowStock ? 'bg-amber-400' : 'bg-[#3058ae]'
                    }`}
                  />
                </span>
              ) : (
                <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-rose-500 shrink-0 shadow-[0_0_6px_rgba(244,63,94,0.9)]" />
              )}

              <span>
                {isOutOfStock
                  ? 'STOK HABIS'
                  : isLowStock
                  ? `Sisa ${product.stock}`
                  : `Stok: ${product.stock}`}
              </span>
            </span>
          </div>
        </div>

        {/* Product Title */}
        <h4
          className={`font-bold text-xs sm:text-base transition-colors leading-snug line-clamp-2 min-h-[2rem] sm:min-h-[2.5rem] ${
            isOutOfStock ? 'text-zinc-300' : 'text-white group-hover:text-blue-400'
          }`}
        >
          {product.name}
        </h4>
      </div>

      {/* Price & Action Section */}
      <div className="mt-3 sm:mt-5 pt-2.5 sm:pt-4 border-t border-[#2e3036] flex flex-col gap-2 sm:gap-3">
        <div>
          {isPromo && !isOutOfStock && product.original_price && (
            <div className="flex items-center gap-1 sm:gap-1.5 text-[9px] sm:text-xs text-zinc-500 font-mono mb-0.5">
              <span className="line-through">{formatPrice(product.original_price)}</span>
              {savingsAmount > 0 && (
                <span className="text-[8px] sm:text-[11px] font-bold text-white bg-[#3058ae] px-1 py-0.5 rounded font-tech">
                  Hemat {formatPrice(savingsAmount)}
                </span>
              )}
            </div>
          )}
          {/* Price displayed in crisp precision font with dual currency conversion */}
          {(() => {
            const dual = formatDualPrice(product.price);
            return (
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span
                  className={`text-base sm:text-2xl font-bold font-price tracking-tight ${
                    isOutOfStock
                      ? 'text-zinc-400 line-through decoration-rose-500/70'
                      : isPromo
                      ? 'text-[#60a5fa] drop-shadow-[0_0_10px_rgba(48,88,174,0.45)]'
                      : 'text-white'
                  }`}
                >
                  {dual.main}
                </span>
                <span className="text-[10px] sm:text-xs text-zinc-400 font-mono">
                  {dual.sub}
                </span>
              </div>
            );
          })()}
        </div>

        {/* Action Buttons: Clear Red Out-of-Stock Banner OR Dual Action Grid */}
        {isOutOfStock ? (
          <div
            className="w-full py-2 sm:py-2.5 px-3 min-h-[38px] sm:min-h-[42px] rounded-lg sm:rounded-xl bg-rose-500/15 border border-rose-500/50 text-rose-300 font-bold text-[10px] sm:text-xs flex items-center justify-center gap-1.5 font-tech tracking-wider uppercase select-none cursor-not-allowed shadow-[0_0_14px_rgba(244,63,94,0.16)]"
            aria-label={`${product.name} stok habis`}
          >
            <Ban className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
            <span>Stok Habis</span>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => promptAddToCart(product)}
              type="button"
              className="py-2 sm:py-2.5 px-1 sm:px-2 min-h-[38px] sm:min-h-[42px] rounded-lg sm:rounded-xl border border-[#2e3036] bg-[#232428] hover:bg-[#2e3036] hover:border-[#3058ae]/60 text-zinc-200 hover:text-white font-tech text-[10px] sm:text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
              title="Tentukan jumlah & tambah ke keranjang"
              aria-label={`Tambah ${product.name} ke keranjang pesanan`}
            >
              <ShoppingCart className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#60a5fa] shrink-0" aria-hidden="true" />
              <span className="truncate hidden xs:inline">+ Keranjang</span>
              <span className="truncate xs:hidden">+ Cart</span>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => onOrder(product)}
              type="button"
              className={`py-2 sm:py-2.5 px-1.5 sm:px-2.5 min-h-[38px] sm:min-h-[42px] rounded-lg sm:rounded-xl font-bold text-[10px] sm:text-xs flex items-center justify-center gap-1 transition-colors shadow-md font-tech tracking-wider uppercase cursor-pointer ${
                isPromo
                  ? 'bg-[#3058ae] hover:bg-[#2563eb] text-white shadow-[#3058ae]/30'
                  : 'bg-[#3058ae] text-white hover:bg-[#2563eb]'
              }`}
              aria-label={`Beli langsung ${product.name}`}
            >
              <span className="truncate hidden sm:inline">Beli Langsung</span>
              <span className="truncate sm:hidden">Beli</span>
              <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
            </motion.button>
          </div>
        )}
      </div>
    </motion.div>
  );
}
