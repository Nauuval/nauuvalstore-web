import { NextResponse } from 'next/server';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { CheckoutStockItem, CheckoutStockLog } from '@/types';

const MAX_RETRIES = 3;

function getServerSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    '';

  if (!url || !key || !url.startsWith('https://') || url.includes('your-supabase')) {
    return null;
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

interface DeductedRecord {
  productId: string;
  name: string;
  quantity: number;
  stockBefore: number;
  stockAfter: number;
}

async function atomicAdjustStock(
  supabase: SupabaseClient,
  productId: string,
  delta: number
): Promise<{
  ok: boolean;
  name?: string;
  stockBefore?: number;
  stockAfter?: number;
  error?: string;
}> {
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const { data: current, error: fetchErr } = await supabase
      .from('products')
      .select('id, name, stock')
      .eq('id', productId)
      .single();

    if (fetchErr || !current) {
      return { ok: false, error: 'Produk tidak ditemukan di database.' };
    }

    const currentStock = Number(current.stock ?? 0);

    // If deducting (delta < 0), validate stock sufficiency
    if (delta < 0) {
      const needed = Math.abs(delta);
      if (currentStock <= 0) {
        return {
          ok: false,
          name: current.name,
          stockBefore: currentStock,
          error: `Stok "${current.name}" sudah habis.`,
        };
      }
      if (currentStock < needed) {
        return {
          ok: false,
          name: current.name,
          stockBefore: currentStock,
          error: `Stok "${current.name}" tersisa ${currentStock} (pesanan Anda ${needed}).`,
        };
      }
    }

    const nextStock = Math.max(0, currentStock + delta);

    // Optimistic Compare-And-Swap update so concurrent checkouts never overwrite each other
    const { data: updatedRows, error: updateErr } = await supabase
      .from('products')
      .update({
        stock: nextStock,
        updated_at: new Date().toISOString(),
      })
      .eq('id', productId)
      .eq('stock', currentStock)
      .select('id, name, stock');

    if (updateErr) {
      return {
        ok: false,
        name: current.name,
        error: `Gagal memperbarui stok "${current.name}": ${updateErr.message}`,
      };
    }

    if (updatedRows && updatedRows.length === 1) {
      return {
        ok: true,
        name: current.name,
        stockBefore: currentStock,
        stockAfter: nextStock,
      };
    }
    // Concurrent modification happened — retry with fresh read
  }

  return {
    ok: false,
    error: 'Terjadi antrean transaksi bersamaan. Silakan coba checkout kembali.',
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = body?.action || 'deduct';
    const supabase = getServerSupabase();

    // =========================================================================
    // ACTION: RESTORE STOCK (Admin cancels / rolls back a web checkout order)
    // =========================================================================
    if (action === 'restore') {
      const productId = typeof body?.productId === 'string' ? body.productId.trim() : '';
      const quantity = Math.floor(Number(body?.quantity) || 0);
      const logId = typeof body?.logId === 'string' ? body.logId.trim() : '';

      if (!productId || quantity <= 0 || quantity > 999) {
        return NextResponse.json(
          { ok: false, error: 'Data pengembalian stok tidak valid.' },
          { status: 400 }
        );
      }

      if (!supabase) {
        return NextResponse.json({ ok: true, mode: 'local' });
      }

      const result = await atomicAdjustStock(supabase, productId, quantity);
      if (!result.ok) {
        return NextResponse.json(
          { ok: false, error: result.error || 'Gagal mengembalikan stok.' },
          { status: 409 }
        );
      }

      // Optional: update checkout_stock_logs if table exists (non-blocking)
      if (logId) {
        try {
          await supabase
            .from('checkout_stock_logs')
            .update({ status: 'RESTORED' })
            .eq('id', logId);
        } catch {
          // Ignore if optional log table is not yet created
        }
      }

      return NextResponse.json({
        ok: true,
        mode: 'supabase',
        productId,
        stockBefore: result.stockBefore,
        stockAfter: result.stockAfter,
      });
    }

    // =========================================================================
    // ACTION: DEDUCT STOCK ON CHECKOUT
    // =========================================================================
    const rawItems: CheckoutStockItem[] = Array.isArray(body?.items) ? body.items : [];
    const orderCode =
      typeof body?.orderCode === 'string' && body.orderCode.trim()
        ? body.orderCode.trim()
        : `NVL-${Math.floor(100000 + Math.random() * 900000)}`;
    const paymentRegion = typeof body?.paymentRegion === 'string' ? body.paymentRegion : 'ID';
    const source: 'DIRECT' | 'CART' = body?.source === 'CART' ? 'CART' : 'DIRECT';

    if (rawItems.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'Tidak ada item untuk diproses.' },
        { status: 400 }
      );
    }

    // Merge duplicate productIds and validate quantities
    const mergedMap = new Map<string, number>();
    for (const item of rawItems) {
      const id = typeof item?.productId === 'string' ? item.productId.trim() : '';
      const qty = Math.floor(Number(item?.quantity) || 0);
      if (!id || qty <= 0 || qty > 999) {
        return NextResponse.json(
          { ok: false, error: 'Jumlah atau produk checkout tidak valid.' },
          { status: 400 }
        );
      }
      mergedMap.set(id, (mergedMap.get(id) || 0) + qty);
    }

    const mergedItems: CheckoutStockItem[] = Array.from(mergedMap.entries()).map(
      ([productId, quantity]) => ({ productId, quantity })
    );

    if (!supabase) {
      return NextResponse.json({ ok: true, mode: 'local', orderCode });
    }

    // Step 1: Upfront stock check across all requested items before writing
    const ids = mergedItems.map((i) => i.productId);
    const { data: existingRows, error: batchFetchErr } = await supabase
      .from('products')
      .select('id, name, stock')
      .in('id', ids);

    if (batchFetchErr || !existingRows) {
      return NextResponse.json(
        { ok: false, error: 'Gagal memeriksa stok produk di server.' },
        { status: 500 }
      );
    }

    const rowById = new Map(existingRows.map((r) => [r.id as string, r]));
    const insufficientItems: { productId: string; name: string; available: number; requested: number }[] = [];

    for (const item of mergedItems) {
      const row = rowById.get(item.productId);
      if (!row) {
        insufficientItems.push({
          productId: item.productId,
          name: item.productId,
          available: 0,
          requested: item.quantity,
        });
      } else if (Number(row.stock ?? 0) < item.quantity) {
        insufficientItems.push({
          productId: item.productId,
          name: String(row.name),
          available: Number(row.stock ?? 0),
          requested: item.quantity,
        });
      }
    }

    if (insufficientItems.length > 0) {
      const first = insufficientItems[0];
      const msg =
        first.available <= 0
          ? `Stok "${first.name}" sudah habis.`
          : `Stok "${first.name}" tersisa ${first.available}, sedangkan pesanan Anda ${first.requested}.`;
      return NextResponse.json(
        { ok: false, error: msg, insufficientItems },
        { status: 409 }
      );
    }

    // Step 2: Atomic CAS deduction per item with full rollback on mid-batch conflict
    const deducted: DeductedRecord[] = [];
    for (const item of mergedItems) {
      const res = await atomicAdjustStock(supabase, item.productId, -item.quantity);
      if (!res.ok) {
        // Rollback previously deducted items in this batch
        for (const prev of deducted) {
          await atomicAdjustStock(supabase, prev.productId, prev.quantity);
        }
        return NextResponse.json(
          {
            ok: false,
            error: res.error || 'Stok tidak mencukupi saat memproses checkout.',
            insufficientItems: [
              {
                productId: item.productId,
                name: res.name || item.productId,
                available: res.stockBefore ?? 0,
                requested: item.quantity,
              },
            ],
          },
          { status: 409 }
        );
      }

      deducted.push({
        productId: item.productId,
        name: res.name || item.productId,
        quantity: item.quantity,
        stockBefore: res.stockBefore ?? 0,
        stockAfter: res.stockAfter ?? 0,
      });
    }

    // Step 3: Build log entries & optionally persist to checkout_stock_logs (non-blocking)
    const nowIso = new Date().toISOString();
    const logs: CheckoutStockLog[] = deducted.map((d, idx) => ({
      id: `stk_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      order_code: orderCode,
      product_id: d.productId,
      product_name: d.name,
      quantity: d.quantity,
      stock_before: d.stockBefore,
      stock_after: d.stockAfter,
      payment_region: paymentRegion,
      source,
      status: 'DEDUCTED',
      created_at: nowIso,
    }));

    try {
      await supabase.from('checkout_stock_logs').insert(logs);
    } catch {
      // Optional log table might not exist yet in Supabase; core stock update succeeded
    }

    return NextResponse.json({
      ok: true,
      mode: 'supabase',
      orderCode,
      updatedProducts: deducted.map((d) => ({
        id: d.productId,
        stock: d.stockAfter,
      })),
      logs,
    });
  } catch (err) {
    console.error('Checkout stock API error:', err);
    return NextResponse.json(
      { ok: false, error: 'Terjadi kesalahan saat memproses pembaruan stok.' },
      { status: 500 }
    );
  }
}
