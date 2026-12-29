'use client';

import React from 'react';
import { ArrowDown, Users, ShieldCheck, Zap, Radio, CheckCircle, Award, Star } from 'lucide-react';
import { StoreSettings } from '@/types';
import TypewriterText from './TypewriterText';
import CountUp from './CountUp';

interface HeroProps {
  settings: StoreSettings;
  totalProducts: number;
  promoCount: number;
  totalTransactions?: number;
  averageRating?: number;
  totalReviews?: number;
}

export default function Hero({
  settings,
  totalProducts = 47,
  promoCount = 7,
  totalTransactions = 1250,
  averageRating = 0,
  totalReviews = 0,
}: HeroProps) {
  // Safe fallbacks so catalog numbers never flash as 0 during hydration or async data load
  const safeTotalProducts = totalProducts > 0 ? totalProducts : 47;
  const safePromoCount = promoCount > 0 ? promoCount : 7;
  const exactTotalReviews = Math.max(0, totalReviews || 0);
  const exactAverageRating = exactTotalReviews > 0 ? Number(averageRating || 0) : 0;

  return (
    <section id="hero-section" className="relative overflow-hidden pt-12 pb-20 lg:pt-20 lg:pb-28 border-b border-[#2e3036] bg-[#1c1c21]">
      {/* 1. Full-Bleed Singularity Cinematic Background Image (Vivid on Mobile & Desktop) */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
        <img
          src="/singularity-hero.jpg"
          alt="Singularity Event Horizon Background"
          className="hero-singularity-img w-full h-full object-cover object-[50%_20%] sm:object-right md:object-center opacity-95 contrast-125 brightness-125 sm:brightness-115 will-change-transform"
        />

        {/* Directional Vignette: On mobile top remains translucent so singularity shines vibrantly; on desktop left-to-right vignette */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#1c1c21]/20 via-[#1c1c21]/75 to-[#1c1c21] sm:bg-gradient-to-r sm:from-[#1c1c21] sm:via-[#1c1c21]/85 sm:via-45% sm:to-transparent pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1c1c21] via-transparent to-black/20 pointer-events-none" />

        {/* Subtle Topo Grid Overlay */}
        <div className="absolute inset-0 bg-topo-grid opacity-25 pointer-events-none" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Technical Top Sub-Bar (Reference 3 Inspired) */}
        <div className="flex items-center justify-between text-[11px] font-mono tracking-widest text-zinc-400 uppercase border-b border-[#2e3036] pb-3 mb-10 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <span className="text-white font-bold flex items-center gap-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#3058ae] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#3058ae]"></span>
              </span>
              ONLINE 24/7
            </span>
            <span className="text-zinc-600 hidden sm:inline">•</span>
            <span className="hidden sm:inline text-zinc-300">ROBLOX JOKI SPECIALIST</span>
          </div>

          <div className="flex items-center gap-3 text-zinc-400">
            <span>SYS // NAUUVALSTORE</span>
            <span className="text-zinc-600">※</span>
          </div>
        </div>

        {/* Main Hero Content */}
        <div className="max-w-3xl">
          {/* Header Star Rating Social Proof (Requested by User) */}
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <a
              href="#bukti-transaksi"
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#232428]/90 border border-[#2e3036] hover:border-[#3058ae] text-zinc-300 text-xs font-semibold tracking-wide backdrop-blur-md transition-all group shadow-sm"
              title="Lihat Semua Testimoni & Bukti Transaksi"
            >
              <div className="flex items-center gap-0.5 text-[#3058ae]">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`w-3.5 h-3.5 ${
                      exactTotalReviews > 0 && s <= Math.round(exactAverageRating)
                        ? 'fill-[#3058ae] text-[#3058ae]'
                        : 'text-zinc-600'
                    }`}
                  />
                ))}
              </div>
              <span className="font-bold font-mono text-white text-xs">
                {exactAverageRating.toFixed(1)} / 5.0
              </span>
              <span className="text-zinc-600 font-mono">•</span>
              <span className="text-zinc-300 group-hover:text-white transition-colors text-[11px] font-mono">
                {exactTotalReviews} Testimoni Pembeli
              </span>
            </a>

            {/* Slogan Pill */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#232428]/80 border border-[#2e3036] text-zinc-300 text-xs font-semibold backdrop-blur-md">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3058ae]" />
              <span>{settings.tagline || 'Termurah • Tercepat • Terpercaya'}</span>
            </div>

            {/* Regional Support Cross-Border QR Badge */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#232428]/80 border border-[#2e3036] text-xs font-semibold backdrop-blur-md">
              <span className="text-xs">🌏</span>
              <span className="text-zinc-300 font-mono text-[11px]">
                🇮🇩 ID • 🇲🇾 MY • 🇸🇬 SG • 🇹🇭 TH
              </span>
              <span className="text-[10px] text-[#60a5fa] font-bold font-mono">
                Cross-Border QR
              </span>
            </div>
          </div>

          {/* Main Headline - Bold, Crisp & Guaranteed Single-Line Fit on Mobile & Desktop */}
          <h1
            className="text-[1.75rem] min-[380px]:text-[2rem] sm:text-5xl lg:text-[3.25rem] xl:text-[3.75rem] font-black tracking-tight sm:tracking-normal text-white uppercase font-brand-bold leading-none drop-shadow-[0_4px_30px_rgba(0,0,0,0.95)] whitespace-nowrap overflow-hidden text-ellipsis"
            style={{ textWrap: 'nowrap' }}
          >
            {settings.store_name?.toUpperCase() || 'NAUUVALSTORE'}
          </h1>

          <p className="mt-3 sm:mt-4 text-xs sm:text-base md:text-lg font-bold tracking-normal sm:tracking-wider text-zinc-200 uppercase font-tech leading-snug">
            Joki &amp; Kebutuhan Roblox Fisch &amp; Blox Fruit
          </p>

          {/* Subtitle in clean, polished high-tech font with royal blue left-accent line & typewriter animation */}
          <div className="mt-3.5 max-w-2xl border-l-2 border-[#3058ae] pl-3.5 sm:pl-4 py-2 bg-[#232428]/70 backdrop-blur-xs rounded-r-xl shadow-[0_0_15px_rgba(48,88,174,0.15)] min-h-[4rem] flex items-center">
            <TypewriterText
              className="text-[11px] sm:text-xs md:text-[13px] text-zinc-200 font-tech font-semibold uppercase tracking-wider leading-relaxed drop-shadow"
              speed={16}
            />
          </div>

          {/* Action Buttons */}
          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <a
              href="#catalog"
              className="px-6 py-3.5 rounded-xl bg-[#3058ae] text-white hover:bg-[#2563eb] font-bold text-xs sm:text-sm transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-[#3058ae]/30 flex items-center gap-2 font-tech uppercase tracking-wider"
            >
              <span>Cek Katalog & Promo</span>
              <ArrowDown className="w-4 h-4" />
            </a>

            <a
              href="#bukti-transaksi"
              className="px-5 py-3.5 rounded-xl bg-[#232428]/90 hover:bg-[#2e3036] text-white font-bold text-xs sm:text-sm border border-[#2e3036] hover:border-[#3058ae]/50 transition-all flex items-center gap-2 backdrop-blur-md"
            >
              <Award className="w-4 h-4 text-[#60a5fa]" />
              <span>Bukti Transaksi Sukses</span>
            </a>

            <a
              href="#whatsapp-hub"
              className="px-5 py-3.5 rounded-xl bg-[#232428]/90 hover:bg-[#2e3036] text-white font-bold text-xs sm:text-sm border border-[#2e3036] hover:border-[#3058ae]/50 transition-all flex items-center gap-2 backdrop-blur-md"
            >
              <Users className="w-4 h-4 text-zinc-400" />
              <span>Pusat WhatsApp</span>
            </a>
          </div>

          {/* Technical Metric Blocks (Reference 3 Inspired with Count-Up animations) */}
          <div className="mt-12 pt-6 border-t border-[#2e3036] grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="metallic-card p-3.5 rounded-xl hover:scale-[1.02] transition-transform">
              <span className="text-[10px] text-zinc-500 uppercase font-mono block">Security</span>
              <p className="text-xl sm:text-2xl font-black text-white font-mono mt-0.5">
                <CountUp to={100} duration={1000} suffix="%" />
              </p>
              <span className="text-[11px] text-zinc-300 font-semibold block">Anti Hackback</span>
            </div>

            <div className="metallic-card p-3.5 rounded-xl hover:scale-[1.02] transition-transform">
              <span className="text-[10px] text-zinc-500 uppercase font-mono block">Katalog</span>
              <p className="text-xl sm:text-2xl font-black text-white font-mono mt-0.5">
                <CountUp to={safeTotalProducts} duration={1200} />
              </p>
              <span className="text-[11px] text-zinc-300 font-semibold block">Layanan Ready</span>
            </div>

            {/* Eye-catching Royal Blue Promo Metric */}
            <div className="metallic-card promo-lime-border p-3.5 rounded-xl relative overflow-hidden group hover:scale-[1.02] transition-transform">
              <span className="text-[10px] font-mono font-bold flex items-center gap-1 promo-lime-text uppercase">
                <Zap className="w-3.5 h-3.5 fill-[#3058ae]" />
                <span>Promo Aktif</span>
              </span>
              <p className="text-xl sm:text-2xl font-black font-mono mt-0.5 promo-lime-text">
                <CountUp to={safePromoCount} duration={1200} />
              </p>
              <span className="text-[11px] text-zinc-200 font-bold block">Diskon Spesial</span>
            </div>

            <div className="metallic-card p-3.5 rounded-xl hover:scale-[1.02] transition-transform">
              <span className="text-[10px] text-zinc-500 uppercase font-mono block">Rating Testimoni</span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <Star className="w-4 h-4 fill-[#3058ae] text-[#3058ae]" />
                <p className="text-xl sm:text-2xl font-black text-white font-mono">
                  <CountUp to={exactAverageRating} decimals={1} duration={1000} />
                </p>
                <span className="text-xs text-zinc-400 font-mono">/5.0</span>
              </div>
              <span className="text-[11px] text-zinc-300 font-semibold block">
                <CountUp to={exactTotalReviews} duration={1400} suffix=" Bukti Ulasan" />
              </span>
            </div>
          </div>
        </div>

        {/* Supported Games Bar with Fisch & Blox Fruits Logos */}
        <div className="mt-14 pt-6 border-t border-[#2e3036]">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs font-mono tracking-wider text-zinc-400 uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3058ae]" />
              <span>SPESIALISASI GAME RESMI:</span>
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <a
                href="#catalog"
                className="metallic-card px-4 py-2.5 rounded-xl flex items-center gap-3 group"
              >
                <img
                  src="/logo-fisch.png"
                  alt="Fisch Roblox"
                  className="h-7 w-auto object-contain brightness-100 group-hover:scale-105 transition-transform"
                />
                <span className="text-xs font-bold text-white uppercase tracking-wide">Fisch Joki & Item</span>
              </a>

              <a
                href="#catalog"
                className="metallic-card px-4 py-2.5 rounded-xl flex items-center gap-3 group"
              >
                <img
                  src="/logo-bloxfruits.png"
                  alt="Blox Fruits Roblox"
                  className="h-7 w-auto object-contain brightness-100 group-hover:scale-105 transition-transform"
                />
                <span className="text-xs font-bold text-white uppercase tracking-wide">Blox Fruits Joki & Fruit</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
