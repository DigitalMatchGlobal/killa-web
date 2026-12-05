import type { NextRequest } from "next/server";

import { deviceFromUserAgent, isBotUserAgent } from "@/lib/ads/clicks";
import { createSupabasePublicClient } from "@/lib/supabase/server";

/**
 * Vistas de banners. El navegador junta las vistas de la página (banner ≥ 50 %
 * visible durante 1 s) y las manda acá en lote con `sendBeacon`.
 *
 * La ruta se llama `/tv/m` (métricas) a propósito: los bloqueadores de anuncios
 * frenan URLs con "ads", "track", "beacon", "pixel" o "impression".
 *
 * No guarda nada del visitante: sólo suma contadores por banner, hora,
 * dispositivo y página (ver migración 20261205130000).
 */
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f-]{36}$/i;

export async function POST(request: NextRequest) {
  const ua = request.headers.get("user-agent");
  if (isBotUserAgent(ua)) return new Response(null, { status: 204 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(null, { status: 204 });
  }

  const raw = (body as { v?: unknown })?.v;
  if (!Array.isArray(raw)) return new Response(null, { status: 204 });

  const items = raw
    .slice(0, 20)
    .filter((i): i is { b: string; p?: string } => typeof i?.b === "string" && UUID.test(i.b))
    .map((i) => ({ b: i.b, p: i.p === "home" || i.p === "article" ? i.p : "other" }));

  if (items.length > 0) {
    const supabase = createSupabasePublicClient();
    await supabase.rpc("register_ad_views", { p_items: items, p_device: deviceFromUserAgent(ua) });
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
