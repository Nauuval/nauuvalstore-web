'use client';

import React from 'react';
import { MessageCircle, Flame, ArrowRight, ShoppingCart } from 'lucide-react';
import { motion } from 'motion/react';
import { Product } from '@/types';
import { formatRupiah } from '@/lib/store-service';
import { useCart } from '@/context/CartContext';

interface ProductCardProps {
  product: Product;
  onOrder: (product: Product) => void;
}

export default function ProductCard({ product, onOrder }: ProductCardProps) {
  const { promptAddToCart } = useCart();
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
      whileHover={{ y: -6, scale: 1.015, transition: { type: 'spring', stiffness: 350, damping: 22 } }}
      whileTap={{ scale: 0.985 }}
      className={`metallic-card rounded-xl sm:rounded-2xl p-3 sm:p-5 flex flex-col justify-between group relative transition-colors duration-300 overflow-hidden hover:shadow-[0_12px_35px_-5px_rgba(0,223,130,0.22)] ${
        isPromo ? 'promo-lime-border shadow-[0_0_20px_rgba(0,223,130,0.22)]' : ''
      }`}
    >
      <div>
        {/* Top Meta Bar (Category + Badges) */}
        <div className="flex items-start justify-between gap-1.5 sm:gap-2 mb-2 sm:mb-3">
          <span className="text-[8px] sm:text-[10px] font-black uppercase tracking-wider px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg bg-[#061d14] border border-[#143e2d] text-[#00df82] font-mono truncate max-w-[90px] sm:max-w-none">
            {product.category}
          </span>

          <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap justify-end">
            {/* Eye-Catching Cyber Mint Promo Badge */}
            {isPromo && (
              <span className="promo-lime-badge px-1.5 sm:px-2.5 py-0.5 rounded text-[8px] sm:text-[11px] font-tech font-bold uppercase tracking-wide flex items-center gap-0.5 sm:gap-1">
                <Flame className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 fill-[#03140d] text-[#03140d] shrink-0" />
                <span>{discountPercent ? `-${discountPercent}%` : 'PROMO'}</span>
              </span>
            )}

            {/* Radar / Sonar Blip Stock Tag */}
            <span
              className={`px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded text-[8px] sm:text-[10px] font-bold border font-mono flex items-center gap-1 sm:gap-1.5 ${
                isOutOfStock
                  ? 'bg-zinc-950 text-zinc-500 border-zinc-800'
                  : isLowStock
                  ? 'bg-amber-950/80 text-amber-300 border-amber-600/70'
                  : 'bg-[#061710] text-[#00df82] border-[#133c2b]'
              }`}
            >
              {/* Radar Sonar Blip Animation */}
              {!isOutOfStock ? (
                <span className="relative flex h-1.5 w-1.5 sm:h-2 sm:w-2 shrink-0">
                  <span
                    className={`animate-radar-blip absolute inline-flex h-full w-full rounded-full opacity-75 ${
                      isLowStock ? 'bg-amber-400' : 'bg-[#00df82]'
                    }`}
                  />
                  <span
                    className={`relative inline-flex rounded-full h-1.5 w-1.5 sm:h-2 sm:w-2 ${
                      isLowStock ? 'bg-amber-400' : 'bg-[#00df82]'
                    }`}
                  />
                </span>
              ) : (
                <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-zinc-600 shrink-0" />
              )}

              <span>
                {isOutOfStock
                  ? 'Habis'
                  : isLowStock
                  ? `Sisa ${product.stock}`
                  : `Stok: ${product.stock}`}
              </span>
            </span>
          </div>
        </div>

        {/* Product Title */}
        <h4 className="font-bold text-white text-xs sm:text-base group-hover:text-emerald-300 transition-colors leading-snug line-clamp-2 min-h-[2rem] sm:min-h-[2.5rem]">
          {product.name}
        </h4>
      </div>

      {/* Price & Action Section */}
      <div className="mt-3 sm:mt-5 pt-2.5 sm:pt-4 border-t border-[#143225] flex flex-col gap-2 sm:gap-3">
        <div>
          {isPromo && product.original_price && (
            <div className="flex items-center gap-1 sm:gap-1.5 text-[9px] sm:text-xs text-zinc-500 font-mono mb-0.5">
              <span className="line-through">{formatRupiah(product.original_price)}</span>
              {savingsAmount > 0 && (
                <span className="text-[8px] sm:text-[11px] font-bold text-[#03140d] bg-[#00df82] px-1 py-0.5 rounded font-tech">
                  Hemat {formatRupiah(savingsAmount)}
                </span>
              )}
            </div>
          )}
          {/* Price displayed in crisp precision font (JetBrains Mono) */}
          <div
            className={`text-base sm:text-2xl font-bold font-price tracking-tight ${
              isPromo ? 'text-[#00df82] drop-shadow-[0_0_10px_rgba(0,223,130,0.35)]' : 'text-white'
            }`}
          >
            {formatRupiah(product.price)}
          </div>
        </div>

        {/* Action Buttons: Dual Action Grid (Add to Cart + Direct Buy) */}
        <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => promptAddToCart(product)}
            disabled={isOutOfStock}
            type="button"
            className="py-1.5 sm:py-2.5 px-1 sm:px-2 rounded-lg sm:rounded-xl border border-[#1b4332] bg-[#071911] hover:bg-[#0e2c1e] hover:border-[#00df82]/60 text-zinc-200 hover:text-white font-tech text-[10px] sm:text-xs font-bold flex items-center justify-center gap-1 transition-colors disabled:opacity-35 disabled:pointer-events-none"
            title="Tentukan jumlah & tambah ke keranjang"
          >
            <ShoppingCart className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#00df82] shrink-0" />
            <span className="truncate hidden xs:inline">+ Keranjang</span>
            <span className="truncate xs:hidden">+ Cart</span>
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onOrder(product)}
            disabled={isOutOfStock}
            type="button"
            className={`py-1.5 sm:py-2.5 px-1.5 sm:px-2.5 rounded-lg sm:rounded-xl font-bold text-[10px] sm:text-xs flex items-center justify-center gap-1 transition-colors shadow-md font-tech tracking-wider uppercase ${
              isOutOfStock
                ? 'bg-zinc-900 text-zinc-600 cursor-not-allowed border border-zinc-800'
                : isPromo
                ? 'bg-[#00df82] hover:bg-[#00c774] text-[#03140d] shadow-[#00df82]/30'
                : 'bg-[#00df82] text-[#03140d] hover:bg-[#00c774]'
            }`}
          >
            <span className="truncate hidden sm:inline">Beli Langsung</span>
            <span className="truncate sm:hidden">Beli</span>
            <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}
