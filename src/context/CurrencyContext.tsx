'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export type CurrencyCode = 'IDR' | 'MYR' | 'SGD';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  name: string;
  shortName: string;
  flag: string;
  rateAgainstIdr: number; // Conversion multiplier from IDR: priceIdr * rateAgainstIdr
  decimals: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  IDR: {
    code: 'IDR',
    symbol: 'Rp',
    name: 'Rupiah (Indonesia)',
    shortName: 'IDR',
    flag: '🇮🇩',
    rateAgainstIdr: 1,
    decimals: 0,
  },
  MYR: {
    code: 'MYR',
    symbol: 'RM',
    name: 'Ringgit (Malaysia)',
    shortName: 'MYR',
    flag: '🇲🇾',
    rateAgainstIdr: 1 / 3550, // 1 MYR ≈ Rp 3.550
    decimals: 1, // e.g. RM 45 or RM 45.1
  },
  SGD: {
    code: 'SGD',
    symbol: 'S$',
    name: 'Dollar (Singapore)',
    shortName: 'SGD',
    flag: '🇸🇬',
    rateAgainstIdr: 1 / 11800, // 1 SGD ≈ Rp 11.800
    decimals: 2, // e.g. S$ 13.50
  },
};

interface CurrencyContextType {
  currency: CurrencyCode;
  setCurrency: (code: CurrencyCode) => void;
  formatPrice: (priceInIdr: number, targetCurrency?: CurrencyCode) => string;
  formatDualPrice: (priceInIdr: number) => { main: string; sub: string };
  convertFromIdr: (priceInIdr: number, targetCurrency?: CurrencyCode) => number;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

const STORAGE_KEY = 'nauuvalstore_currency_v1';

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<CurrencyCode>('IDR');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && (saved === 'IDR' || saved === 'MYR' || saved === 'SGD')) {
        setCurrencyState(saved as CurrencyCode);
      }
    } catch {
      // Ignore localStorage errors
    }
  }, []);

  const setCurrency = (code: CurrencyCode) => {
    setCurrencyState(code);
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // Ignore localStorage errors
    }
  };

  const convertFromIdr = (priceInIdr: number, targetCurrency?: CurrencyCode): number => {
    const target = targetCurrency || currency;
    const config = CURRENCIES[target];
    if (!config) return priceInIdr;
    return priceInIdr * config.rateAgainstIdr;
  };

  const formatPrice = (priceInIdr: number, targetCurrency?: CurrencyCode): string => {
    const target = targetCurrency || currency;
    const config = CURRENCIES[target];
    if (!config) return `Rp ${priceInIdr.toLocaleString('id-ID')}`;

    if (target === 'IDR') {
      return `Rp ${Math.round(priceInIdr).toLocaleString('id-ID')}`;
    }

    const converted = priceInIdr * config.rateAgainstIdr;
    // If it's very close to an integer, show no decimal
    if (Math.abs(converted - Math.round(converted)) < 0.05) {
      return `${config.symbol} ${Math.round(converted)}`;
    }

    return `${config.symbol} ${converted.toFixed(config.decimals)}`;
  };

  const formatDualPrice = (priceInIdr: number): { main: string; sub: string } => {
    if (currency === 'MYR') {
      const main = formatPrice(priceInIdr, 'MYR');
      const sub = `(Rp ${Math.round(priceInIdr).toLocaleString('id-ID')})`;
      return { main, sub };
    }

    if (currency === 'SGD') {
      const main = formatPrice(priceInIdr, 'SGD');
      const sub = `(Rp ${Math.round(priceInIdr).toLocaleString('id-ID')})`;
      return { main, sub };
    }

    // Default IDR
    const main = formatPrice(priceInIdr, 'IDR');
    const myrEstimated = formatPrice(priceInIdr, 'MYR');
    const sub = `(± ${myrEstimated})`;
    return { main, sub };
  };

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        setCurrency,
        formatPrice,
        formatDualPrice,
        convertFromIdr,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (!context) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return context;
}
