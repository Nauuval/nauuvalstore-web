'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { MessageCircle, Shield, Menu, X, ArrowUpRight, ShoppingCart } from 'lucide-react';
import { StoreSettings } from '@/types';
import { buildWhatsAppConsultUrl } from '@/lib/store-service';
import { useCart } from '@/context/CartContext';
import CurrencySwitcher from '@/components/CurrencySwitcher';

interface NavbarProps {
  settings: StoreSettings;
}

export default function Navbar({ settings }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { totalItems, openCart } = useCart();

  const navLinks = [
    { name: 'Katalog', href: '#catalog' },
    { name: 'Cara Order', href: '#how-to-order' },
    { name: 'Testimoni', href: '#bukti-transaksi' },
    { name: 'FAQ', href: '#faq' },
  ];

  return (
    <nav className="sticky top-0 z-40 w-full backdrop-blur-xl bg-[#1c1c21]/90 border-b border-[#2e3036]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20">
          {/* Logo & Brand */}
          <Link href="/" className="flex items-center gap-2.5 sm:gap-3 group shrink-0">
            <div className="relative w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#252629] border border-[#2e3036] p-1 flex items-center justify-center overflow-hidden group-hover:border-[#3058ae] transition-colors shrink-0">
              <img
                src="/logo-store.png"
                alt="nauuvalstore logo"
                className="w-full h-full object-contain"
              />
            </div>

            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="font-black text-sm sm:text-lg tracking-tight text-white font-mono uppercase group-hover:text-blue-400 transition-colors whitespace-nowrap">
                  {settings.store_name || 'nauuvalstore'}
                </span>
                <span className="text-[9px] px-1.5 py-0.2 rounded bg-[#1c1c1f] border border-[#3058ae]/50 text-[#60a5fa] font-bold font-tech uppercase tracking-wider hidden sm:inline-block">
                  OFFICIAL
                </span>
              </div>
              <p className="text-[9px] text-zinc-400 font-semibold tracking-wider uppercase whitespace-nowrap hidden xl:block">
                {settings.tagline || 'TERMURAH - TERCEPAT - TERPERCAYA'}
              </p>
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <div className="hidden lg:flex items-center gap-6 xl:gap-8 text-xs font-bold font-mono tracking-wider text-zinc-300 uppercase">
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                className="hover:text-white transition-colors py-1 relative group whitespace-nowrap"
              >
                {link.name}
                <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-[#3058ae] transition-all duration-200 group-hover:w-full" />
              </a>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="hidden sm:flex items-center gap-2">
            {/* Currency Switcher (IDR / MYR / SGD) */}
            <CurrencySwitcher />

            {/* Shopping Cart Button */}
            <button
              onClick={openCart}
              type="button"
              className="h-10 px-3.5 rounded-xl text-xs font-semibold text-white bg-[#252629] border border-[#2e3036] hover:border-[#3058ae] transition-colors flex items-center gap-2 relative group cursor-pointer whitespace-nowrap"
              title="Buka Keranjang Pesanan"
              aria-label={`Buka Keranjang Pesanan, total ${totalItems} item`}
            >
              <ShoppingCart className="w-4 h-4 text-[#60a5fa] group-hover:scale-110 transition-transform" aria-hidden="true" />
              <span className="font-tech uppercase tracking-wide">Keranjang</span>
              {totalItems > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#3058ae] text-white font-bold font-price text-[10px] shadow-sm shadow-[#3058ae]/50 animate-pulse">
                  {totalItems}
                </span>
              )}
            </button>

            {/* WhatsApp Quick Chat */}
            <a
              href={buildWhatsAppConsultUrl(settings.wa_number)}
              target="_blank"
              rel="noopener noreferrer"
              className="h-10 px-3.5 rounded-xl bg-[#3058ae] text-white hover:bg-[#2563eb] font-bold text-xs flex items-center gap-1.5 shadow-md shadow-[#3058ae]/25 transition-all hover:scale-[1.02] active:scale-[0.98] font-tech uppercase tracking-wide cursor-pointer whitespace-nowrap"
              aria-label="Chat Admin WhatsApp Resmi"
            >
              <MessageCircle className="w-3.5 h-3.5 text-white" aria-hidden="true" />
              <span>Chat WA</span>
            </a>

            {/* Discreet Admin Control Panel Icon */}
            <Link
              href="/admin"
              className="w-10 h-10 rounded-xl text-zinc-400 hover:text-white bg-[#252629] hover:bg-[#2e3036] border border-[#2e3036] hover:border-[#3058ae]/60 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title="Admin Panel"
              aria-label="Buka Admin Control Panel"
            >
              <Shield className="w-4 h-4 text-zinc-400 hover:text-[#60a5fa] transition-colors" aria-hidden="true" />
            </Link>
          </div>

          {/* Mobile Header Elements (Target 40-44px for ergonomics & spacious layout) */}
          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            {/* Mobile Currency Switcher */}
            <CurrencySwitcher />

            {/* Mobile Cart Trigger */}
            <button
              onClick={openCart}
              type="button"
              className="w-10 h-10 rounded-xl text-white bg-[#252629] border border-[#2e3036] relative flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              aria-label={`Buka Keranjang Pesanan (${totalItems} item)`}
            >
              <ShoppingCart className="w-4 h-4 text-[#60a5fa]" aria-hidden="true" />
              {totalItems > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[1.1rem] h-[1.1rem] px-1 rounded-full bg-[#3058ae] text-white font-bold font-price text-[9px] flex items-center justify-center animate-pulse shadow-[0_0_8px_rgba(48,88,174,0.6)]">
                  {totalItems}
                </span>
              )}
            </button>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="w-10 h-10 rounded-xl text-zinc-400 hover:text-white bg-[#252629] border border-[#2e3036] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              aria-label={mobileMenuOpen ? 'Tutup navigasi menu' : 'Buka navigasi menu'}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#2e3036] bg-[#1c1c21]/95 backdrop-blur-2xl px-4 pt-3 pb-6 space-y-3">
          <div className="space-y-1">
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-xl text-sm font-semibold text-zinc-300 hover:bg-[#252629] hover:text-white transition-colors"
              >
                {link.name}
              </a>
            ))}
          </div>

          <div className="pt-3 border-t border-[#2e3036] flex flex-col gap-2.5">
            <a
              href={buildWhatsAppConsultUrl(settings.wa_number)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-4 rounded-xl bg-[#3058ae] text-white font-bold text-center flex items-center justify-center gap-2 text-xs"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Chat Admin WhatsApp</span>
            </a>
            <Link
              href="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full py-2 px-4 rounded-xl bg-[#252629] border border-[#2e3036] text-zinc-300 font-semibold text-center flex items-center justify-center gap-2 text-xs"
            >
              <Shield className="w-4 h-4 text-[#60a5fa]" />
              <span>Buka Admin Panel</span>
            </Link>
          </div>
        </div>
      )}
    </nav>
  );
}
