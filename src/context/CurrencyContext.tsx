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
  resetToAutoDetect: () => void;
  formatPrice: (priceInIdr: number, targetCurrency?: CurrencyCode) => string;
  formatDualPrice: (priceInIdr: number) => { main: string; sub: string };
  convertFromIdr: (priceInIdr: number, targetCurrency?: CurrencyCode) => number;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

const STORAGE_KEY = 'nauuvalstore_currency_v1';
const MANUAL_OVERRIDE_KEY = 'nauuvalstore_currency_manual_override_v1';
const DETECTED_COUNTRY_KEY = 'nauuvalstore_detected_country_v1';

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<CurrencyCode>('IDR');
  const [detectedCountry, setDetectedCountry] = useState<string>('ID');
  const [isAutoDetected, setIsAutoDetected] = useState<boolean>(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    // 1. URL Query Parameter Support (?currency=MYR or ?country=MY or ?geo=MY)
    try {
      if (typeof window !== 'undefined') {
        const searchParams = new URLSearchParams(window.location.search);
        const urlCurrency = searchParams.get('currency')?.toUpperCase();
        const urlCountry = (searchParams.get('country') || searchParams.get('geo'))?.toUpperCase();

        if (urlCurrency && (urlCurrency === 'IDR' || urlCurrency === 'MYR' || urlCurrency === 'SGD')) {
          setCurrencyState(urlCurrency as CurrencyCode);
          setDetectedCountry(urlCurrency === 'MYR' ? 'MY' : urlCurrency === 'SGD' ? 'SG' : 'ID');
          setIsAutoDetected(true);
          console.log(`[CurrencyDetector] Forced by ?currency=${urlCurrency}`);
          return;
        }

        if (urlCountry) {
          const mapped = urlCountry === 'MY' ? 'MYR' : urlCountry === 'SG' ? 'SGD' : 'IDR';
          setCurrencyState(mapped);
          setDetectedCountry(urlCountry);
          setIsAutoDetected(true);
          console.log(`[CurrencyDetector] Forced by ?country=${urlCountry} -> ${mapped}`);
          return;
        }
      }
    } catch {
      // Ignore URL parsing errors
    }

    // 2. Read existing saved state
    let savedCurrency: CurrencyCode | null = null;
    let hasManualOverride = false;
    let lastCountry = '';
    try {
      savedCurrency = localStorage.getItem(STORAGE_KEY) as CurrencyCode;
      hasManualOverride = localStorage.getItem(MANUAL_OVERRIDE_KEY) === 'true';
      lastCountry = localStorage.getItem(DETECTED_COUNTRY_KEY) || '';

      if (savedCurrency && (savedCurrency === 'IDR' || savedCurrency === 'MYR' || savedCurrency === 'SGD')) {
        setCurrencyState(savedCurrency);
      }
    } catch {
      // Ignore localStorage errors
    }

    // 3. Fast Timezone heuristic (immediate initial hint before IP completes)
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (timeZone.includes('Kuala_Lumpur') || timeZone.includes('Kuching')) {
        if (!hasManualOverride || lastCountry !== 'MY') {
          setCurrencyState('MYR');
          setDetectedCountry('MY');
          setIsAutoDetected(true);
        }
      } else if (timeZone.includes('Singapore')) {
        if (!hasManualOverride || lastCountry !== 'SG') {
          setCurrencyState('SGD');
          setDetectedCountry('SG');
          setIsAutoDetected(true);
        }
      }
    } catch {
      // Ignore Intl errors
    }

    // 4. Live Client-Side Direct IP Lookup (Goes directly through user's VPN tunnel)
    const detectIpCountry = async () => {
      let resolvedCountry = '';

      // Direct client check 1: GeoJS (super fast, full CORS, accurate with VPN)
      try {
        const res = await fetch('https://get.geojs.io/v1/ip/country.json', {
          cache: 'no-store',
          signal: AbortSignal.timeout(3000),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.country && typeof data.country === 'string') {
            resolvedCountry = data.country.trim().toUpperCase();
            console.log('[CurrencyDetector] Detected country via GeoJS:', resolvedCountry);
          }
        }
      } catch {
        // Fallback to Service 2
      }

      // Direct client check 2: Country.is
      if (!resolvedCountry) {
        try {
          const res = await fetch('https://api.country.is/', {
            cache: 'no-store',
            signal: AbortSignal.timeout(3000),
          });
          if (res.ok) {
            const data = await res.json();
            if (data?.country && typeof data.country === 'string') {
              resolvedCountry = data.country.trim().toUpperCase();
              console.log('[CurrencyDetector] Detected country via Country.is:', resolvedCountry);
            }
          }
        } catch {
          // Fallback to internal route
        }
      }

      // Direct client check 3: Internal /api/geo
      if (!resolvedCountry) {
        try {
          const res = await fetch('/api/geo', {
            cache: 'no-store',
            signal: AbortSignal.timeout(3000),
          });
          if (res.ok) {
            const data = await res.json();
            if (data?.country && typeof data.country === 'string') {
              resolvedCountry = data.country.trim().toUpperCase();
              console.log('[CurrencyDetector] Detected country via /api/geo:', resolvedCountry);
            }
          }
        } catch {
          // Ignore
        }
      }

      if (!resolvedCountry) return;

      setDetectedCountry(resolvedCountry);

      // If location changed (e.g. user turned on VPN to Malaysia, or came back to Indonesia),
      // we ALWAYS auto-switch currency and clear previous manual lock.
      const locationChanged = lastCountry !== resolvedCountry;

      try {
        localStorage.setItem(DETECTED_COUNTRY_KEY, resolvedCountry);
      } catch {}

      if (locationChanged) {
        try {
          localStorage.removeItem(MANUAL_OVERRIDE_KEY);
        } catch {}

        if (resolvedCountry === 'MY') {
          setCurrencyState('MYR');
          setIsAutoDetected(true);
          try {
            localStorage.setItem(STORAGE_KEY, 'MYR');
          } catch {}
          console.log('[CurrencyDetector] Location changed to Malaysia -> Currency set to MYR (RM)');
          return;
        }

        if (resolvedCountry === 'SG') {
          setCurrencyState('SGD');
          setIsAutoDetected(true);
          try {
            localStorage.setItem(STORAGE_KEY, 'SGD');
          } catch {}
          console.log('[CurrencyDetector] Location changed to Singapore -> Currency set to SGD (S$)');
          return;
        }

        if (resolvedCountry === 'ID') {
          setCurrencyState('IDR');
          setIsAutoDetected(true);
          try {
            localStorage.setItem(STORAGE_KEY, 'IDR');
          } catch {}
          console.log('[CurrencyDetector] Location changed to Indonesia -> Currency set to IDR (Rp)');
          return;
        }
      }

      // If location is the same and user hasn't explicitly overridden currency
      const manualOverrideActive = localStorage.getItem(MANUAL_OVERRIDE_KEY) === 'true';
      if (!manualOverrideActive) {
        if (resolvedCountry === 'MY') {
          setCurrencyState('MYR');
          setIsAutoDetected(true);
        } else if (resolvedCountry === 'SG') {
          setCurrencyState('SGD');
          setIsAutoDetected(true);
        } else if (resolvedCountry === 'ID') {
          setCurrencyState('IDR');
          setIsAutoDetected(true);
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

  const resetToAutoDetect = () => {
    try {
      localStorage.removeItem(MANUAL_OVERRIDE_KEY);
      localStorage.removeItem(DETECTED_COUNTRY_KEY);
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    // Re-trigger auto switch based on currently detected country
    if (detectedCountry === 'MY') {
      setCurrencyState('MYR');
      setIsAutoDetected(true);
    } else if (detectedCountry === 'SG') {
      setCurrencyState('SGD');
      setIsAutoDetected(true);
    } else {
      setCurrencyState('IDR');
      setIsAutoDetected(true);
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
        resetToAutoDetect,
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
