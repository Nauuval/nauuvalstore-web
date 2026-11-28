'use client';

import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, RotateCcw } from 'lucide-react';
import { useCurrency, CURRENCIES, CurrencyCode } from '@/context/CurrencyContext';

interface CurrencySwitcherProps {
  className?: string;
  isCompact?: boolean;
}

export default function CurrencySwitcher({
  className = '',
  isCompact = false,
}: CurrencySwitcherProps) {
  const { currency, setCurrency, resetToAutoDetect, isAutoDetected, detectedCountry } = useCurrency();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const activeConfig = CURRENCIES[currency];

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={dropdownRef} className={`relative inline-block ${className}`}>
      {/* Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Pilih Mata Uang: Saat ini ${activeConfig.name}`}
        className="h-10 px-2 sm:px-2.5 rounded-xl bg-[#232428] hover:bg-[#2e3036] border border-[#2e3036] hover:border-[#3058ae]/60 text-white flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer select-none text-xs"
      >
        <span className="text-sm leading-none" role="img" aria-label={activeConfig.name}>
          {activeConfig.flag}
        </span>
        <span className="font-bold font-mono text-zinc-100 text-[11px] sm:text-xs">
          {activeConfig.code}
        </span>
        {isAutoDetected && (
          <span
            className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0"
            title={`Otomatis terdeteksi dari lokasi (${detectedCountry})`}
          />
        )}
        <ChevronDown
          className={`w-3 h-3 text-zinc-400 transition-transform ${
            isOpen ? 'rotate-180 text-[#60a5fa]' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          role="listbox"
          aria-label="Pilihan Mata Uang"
          className="absolute right-0 mt-1.5 w-56 rounded-xl bg-[#1c1c21] border border-[#2e3036] shadow-[0_10px_35px_rgba(0,0,0,0.85),0_0_15px_rgba(48,88,174,0.2)] p-1.5 z-50 text-xs backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150"
        >
          {/* Header Note */}
          <div className="px-2.5 py-1.5 border-b border-[#2e3036] mb-1 flex items-center justify-between">
            <div>
              <span className="text-[10px] text-zinc-400 font-mono block">
                MATA UANG {isAutoDetected ? `(IP: ${detectedCountry})` : ''}
              </span>
              <span className="text-[10px] text-[#60a5fa] block font-semibold mt-0.5">
                Support QRIS Antarnegara
              </span>
            </div>
            {isAutoDetected && (
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono font-semibold">
                Auto
              </span>
            )}
          </div>

          {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => {
            const config = CURRENCIES[code];
            const isSelected = currency === code;

            return (
              <button
                key={code}
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  setCurrency(code);
                  setIsOpen(false);
                }}
                className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between transition-colors text-left cursor-pointer ${
                  isSelected
                    ? 'bg-[#3058ae]/20 text-white font-bold border border-[#3058ae]/50'
                    : 'text-zinc-300 hover:text-white hover:bg-[#252629]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-base leading-none">{config.flag}</span>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-xs">{config.code}</span>
                      <span className="text-zinc-400 text-[11px]">({config.symbol})</span>
                    </div>
                    <span className="text-[10px] text-zinc-400 block leading-tight">
                      {code === 'MYR'
                        ? 'DuitNow / Maybank / TNG'
                        : code === 'SGD'
                        ? 'NETS / DBS / PayNow'
                        : 'QRIS / Bank / E-Wallet'}
                    </span>
                  </div>
                </div>

                {isSelected && (
                  <Check className="w-3.5 h-3.5 text-[#60a5fa] shrink-0" aria-hidden="true" />
                )}
              </button>
            );
          })}

          {/* Reset button to clear manual lock and re-detect */}
          <div className="pt-1 mt-1 border-t border-[#2e3036]">
            <button
              onClick={() => {
                resetToAutoDetect();
                setIsOpen(false);
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-[10px] text-zinc-400 hover:text-white hover:bg-[#252629] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              title="Reset ke deteksi otomatis sesuai IP perangkat/VPN"
            >
              <RotateCcw className="w-3 h-3 text-zinc-400" />
              <span>Reset Deteksi Otomatis (IP)</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
