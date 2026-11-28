import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const headers = {
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    'CDN-Cache-Control': 'no-store',
    'Vercel-CDN-Cache-Control': 'no-store',
  };

  // 1. Check Vercel edge IP geolocation header (when deployed on Vercel)
  const vercelCountry = req.headers.get('x-vercel-ip-country');
  if (vercelCountry) {
    const country = vercelCountry.toUpperCase();
    const currency = country === 'MY' ? 'MYR' : country === 'SG' ? 'SGD' : 'IDR';
    return NextResponse.json(
      { country, currency, source: 'vercel-edge' },
      { headers }
    );
  }

  // 2. Check Cloudflare IP geolocation header
  const cfCountry = req.headers.get('cf-ipcountry');
  if (cfCountry && cfCountry !== 'XX') {
    const country = cfCountry.toUpperCase();
    const currency = country === 'MY' ? 'MYR' : country === 'SG' ? 'SGD' : 'IDR';
    return NextResponse.json(
      { country, currency, source: 'cloudflare-edge' },
      { headers }
    );
  }

  // 3. Check client IP from proxy headers (x-forwarded-for or x-real-ip)
  const forwarded = req.headers.get('x-forwarded-for');
  const clientIp = forwarded ? forwarded.split(',')[0].trim() : null;

  try {
    const queryUrl = clientIp && clientIp !== '127.0.0.1' && clientIp !== '::1'
      ? `https://get.geojs.io/v1/ip/country.json?ip=${encodeURIComponent(clientIp)}`
      : 'https://get.geojs.io/v1/ip/country.json';

    const res = await fetch(queryUrl, {
      cache: 'no-store',
      signal: AbortSignal.timeout(2000),
    });

    if (res.ok) {
      const data = await res.json();
      const rawCountry = Array.isArray(data) ? data[0]?.country : data?.country;
      if (rawCountry && typeof rawCountry === 'string') {
        const country = rawCountry.trim().toUpperCase();
        const currency = country === 'MY' ? 'MYR' : country === 'SG' ? 'SGD' : 'IDR';
        return NextResponse.json(
          { country, currency, source: 'geojs' },
          { headers }
        );
      }
    }
  } catch {
    // Network fallback
  }

  return NextResponse.json(
    { country: 'ID', currency: 'IDR', source: 'default' },
    { headers }
  );
}
