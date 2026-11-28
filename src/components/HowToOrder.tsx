'use client';

import React from 'react';
import { MousePointerClick, CheckSquare, CreditCard, Rocket, ArrowRight } from 'lucide-react';

export default function HowToOrder() {
  const steps = [
    {
      step: '01',
      title: 'Pilih Layanan & Cek Stok',
      description: 'Pilih produk yang kamu inginkan di katalog. Perhatikan label stok realtime dan badge Produk Promo.',
      icon: MousePointerClick,
    },
    {
      step: '02',
      title: 'Order via WhatsApp',
      description: 'Klik "Order via WhatsApp", sistem otomatis merapikan format pemesanan berisi produk dan harga.',
      icon: CheckSquare,
    },
    {
      step: '03',
      title: 'Konfirmasi Pembayaran',
      description: 'Admin memberikan QRIS resmi (Mendukung bank lokal Indonesia & Cross-Border QR: Malaysia DuitNow/TNG, Singapore NETS, Thailand PromptPay).',
      icon: CreditCard,
    },
    {
      step: '04',
      title: 'Pengerjaan Kilat & Bergaransi',
      description: 'Akun diproses via Private Server secara manual tanpa script exploit. Garansi aman 100%.',
      icon: Rocket,
    },
  ];

  return (
    <section id="cara-order" className="py-14 sm:py-20 relative bg-[#1c1c21] border-b border-[#2e3036] scroll-mt-20">
      <div className="absolute inset-0 bg-topo-grid opacity-20 pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center max-w-2xl mx-auto mb-12 gsap-section-header">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#252629] border border-[#2e3036] text-zinc-300 text-xs font-semibold mb-3">
            <span className="w-1.5 h-1.5 rounded-full bg-[#3058ae]" />
            <span>Alur Pemesanan</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-black text-white uppercase tracking-tight font-mono">
            Cara Order di nauuvalstore
          </h2>
          <p className="mt-2 text-zinc-400 text-xs sm:text-sm">
            4 Langkah mudah dan transparan langsung terhubung dengan admin resmi.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {steps.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="step-card metallic-card rounded-2xl p-6 flex flex-col justify-between relative group hover:scale-[1.02] transition-transform"
              >
                <div className="absolute top-3 right-4 font-mono font-black text-4xl text-zinc-800 select-none pointer-events-none group-hover:text-zinc-600 transition-colors">
                  {item.step}
                </div>

                <div>
                  <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-700 flex items-center justify-center text-white mb-4 group-hover:bg-white group-hover:text-black transition-colors">
                    <Icon className="w-5 h-5" />
                  </div>

                  <h3 className="text-base font-bold text-white mb-2">
                    {item.title}
                  </h3>

                  <p className="text-xs text-zinc-400 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Regional Cross-Border QR Highlight Card */}
        <div className="mt-8 p-4 sm:p-5 rounded-2xl bg-[#232428] border border-[#2e3036] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#3058ae]/20 border border-[#3058ae]/40 text-[#60a5fa] flex items-center justify-center shrink-0 text-xl">
              🌏
            </div>
            <div>
              <span className="font-bold text-white text-xs sm:text-sm block">
                Menerima Pembayaran Cross-Border QR Lintas Negara
              </span>
              <span className="text-zinc-400 text-[11px] block mt-0.5">
                🇲🇾 Malaysia (DuitNow / Maybank / TNG) • 🇸🇬 Singapore (NETS / DBS PayLah) • 🇹🇭 Thailand (PromptPay)
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <span className="px-3 py-1.5 rounded-full bg-[#3058ae]/20 border border-[#3058ae]/40 text-[#60a5fa] font-mono text-[11px] font-bold">
              Konversi Instan via App Bank Lokal Anda
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
