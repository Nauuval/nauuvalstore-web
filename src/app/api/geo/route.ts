import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  // 1. Check Vercel edge IP geolocation header
  const vercelCountry = req.headers.get('x-vercel-ip-country');
  if (vercelCountry) {
    const country = vercelCountry.toUpperCase();
    const currency = country === 'MY' ? 'MYR' : country === 'SG' ? 'SGD' : 'IDR';
    return NextResponse.json({
      country,
      currency,
      source: 'vercel-edge-header',
    });
  }

  // 2. Check Cloudflare IP geolocation header
  const cfCountry = req.headers.get('cf-ipcountry');
  if (cfCountry && cfCountry !== 'XX') {
    const country = cfCountry.toUpperCase();
    const currency = country === 'MY' ? 'MYR' : country === 'SG' ? 'SGD' : 'IDR';
    return NextResponse.json({
      country,
      currency,
      source: 'cloudflare-header',
    });
  }

  // 3. Fallback: Query fast public IP geo endpoint
  try {
    const res = await fetch('https://api.country.is/', {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(2000),
    });
    if (res.ok) {
      const data = await res.json();
      const country = (data.country || 'ID').toUpperCase();
      const currency = country === 'MY' ? 'MYR' : country === 'SG' ? 'SGD' : 'IDR';
      return NextResponse.json({
        country,
        currency,
        source: 'country-is-api',
      });
    }
  } catch {
    // Ignore timeout / network failure
  }

  // Default fallback
  return NextResponse.json({
    country: 'ID',
    currency: 'IDR',
    source: 'default',
  });
}
