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
  detectedCountry: string; // e.g. 'ID' | 'MY' | 'SG' | 'TH'
  isAutoDetected: boolean;
  setCurrency: (code: CurrencyCode) => void;
  formatPrice: (priceInIdr: number, targetCurrency?: CurrencyCode) => string;
  formatDualPrice: (priceInIdr: number) => { main: string; sub: string };
  convertFromIdr: (priceInIdr: number, targetCurrency?: CurrencyCode) => number;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

const STORAGE_KEY = 'nauuvalstore_currency_v1';
const MANUAL_OVERRIDE_KEY = 'nauuvalstore_currency_manual_override_v1';

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<CurrencyCode>('IDR');
  const [detectedCountry, setDetectedCountry] = useState<string>('ID');
  const [isAutoDetected, setIsAutoDetected] = useState<boolean>(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    let hasManualOverride = false;
    try {
      hasManualOverride = localStorage.getItem(MANUAL_OVERRIDE_KEY) === 'true';
      const saved = localStorage.getItem(STORAGE_KEY);
      if (hasManualOverride && saved && (saved === 'IDR' || saved === 'MYR' || saved === 'SGD')) {
        setCurrencyState(saved as CurrencyCode);
        return; // User explicitly set this, respect their choice
      }
    } catch {
      // Ignore localStorage errors
    }

    // --- STEP 1: Instant 0ms Timezone Heuristic (Zero network latency) ---
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (timeZone.includes('Kuala_Lumpur') || timeZone.includes('Kuching')) {
        setCurrencyState('MYR');
        setDetectedCountry('MY');
        setIsAutoDetected(true);
      } else if (timeZone.includes('Singapore')) {
        setCurrencyState('SGD');
        setDetectedCountry('SG');
        setIsAutoDetected(true);
      } else if (timeZone.includes('Bangkok')) {
        setDetectedCountry('TH');
      } else if (
        timeZone.includes('Jakarta') ||
        timeZone.includes('Makassar') ||
        timeZone.includes('Jayapura') ||
        timeZone.includes('Pontianak')
      ) {
        setCurrencyState('IDR');
        setDetectedCountry('ID');
      }
    } catch {
      // Ignore Intl errors
    }

    // --- STEP 2: Asynchronous IP Geolocation Detection ---
    const detectIpCountry = async () => {
      try {
        // Query our server /api/geo endpoint (checks Vercel edge x-vercel-ip-country header)
        const res = await fetch('/api/geo');
        if (res.ok) {
          const data = await res.json();
          if (data?.country) {
            setDetectedCountry(data.country);
            // If user hasn't manually overridden, set the currency
            const isManual = localStorage.getItem(MANUAL_OVERRIDE_KEY) === 'true';
            if (!isManual && data.currency && (data.currency === 'IDR' || data.currency === 'MYR' || data.currency === 'SGD')) {
              setCurrencyState(data.currency);
              setIsAutoDetected(true);
              return;
            }
          }
        }
      } catch {
        // Fallback to public client-side IP lookup if local dev or API fail
        try {
          const clientRes = await fetch('https://api.country.is/');
          if (clientRes.ok) {
            const clientData = await clientRes.json();
            const country = (clientData.country || '').toUpperCase();
            if (country) {
              setDetectedCountry(country);
              const isManual = localStorage.getItem(MANUAL_OVERRIDE_KEY) === 'true';
              if (!isManual) {
                if (country === 'MY') {
                  setCurrencyState('MYR');
                  setIsAutoDetected(true);
                } else if (country === 'SG') {
                  setCurrencyState('SGD');
                  setIsAutoDetected(true);
                }
              }
            }
          }
        } catch {
          // Keep current state
        }
      }
    };

    detectIpCountry();
  }, []);

  const setCurrency = (code: CurrencyCode) => {
    setCurrencyState(code);
    setIsAutoDetected(false);
    try {
      localStorage.setItem(STORAGE_KEY, code);
      localStorage.setItem(MANUAL_OVERRIDE_KEY, 'true');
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
        detectedCountry,
        isAutoDetected,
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
