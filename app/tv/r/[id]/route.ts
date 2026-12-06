import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";

import { createSupabasePublicClient } from "@/lib/supabase/server";

import { deviceFromUserAgent, isCountableClick, normalizePage } from "@/lib/ads/clicks";
import { isAdSlotId } from "@/lib/ads/types";
import { withUtm } from "@/lib/ads/utm";

/**
 * Clic en un banner: suma 1 y redirige (302) al destino guardado en la base.
 * El destino nunca viaja en la URL → no hay redirección abierta (spec §7).
 *
 * - Banner pausado, vencido o inexistente → a /tv, sin contar.
 * - No cuentan: bots conocidos, HEAD, precargas, ni más de un clic cada 30 s
 *   del mismo visitante al mismo banner. La IP no se guarda: se usa un hash
 *   en memoria y se descarta.
 *
 * ⚠ El límite por visitante vive en la memoria de cada instancia de Vercel:
 *   es un filtro razonable, no exacto. Si hiciera falta exactitud, va a la base.
 *
 * Al destino se le agregan las UTM de Killa TV (`lib/ads/utm.ts`) para que el
 * anunciante vea en su Analytics las visitas que le llegan desde acá.
 */

const WINDOW_MS = 30_000;
const recent = new Map<string, number>();

function seenRecently(key: string, now: number) {
  if (recent.size > 5000) {
    for (const [k, t] of recent) if (now - t > WINDOW_MS) recent.delete(k);
  }
  const last = recent.get(key);
  recent.set(key, now);
  return last !== undefined && now - last < WINDOW_MS;
}

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, ctx: RouteContext<"/tv/r/[id]">) {
  const { id } = await ctx.params;
  // Relativo: detrás de un proxy o en `next dev -H 0.0.0.0`, `request.url`
  // puede traer un host que no es el que ve el visitante.
  const home = "/tv";

  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return new Response(null, { status: 302, headers: { Location: home, "Cache-Control": "no-store" } });
  }

  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  const visitor = createHash("sha256").update(`${ip}|${id}`).digest("hex").slice(0, 24);

  const countable = isCountableClick(request.method, request.headers) && !seenRecently(visitor, Date.now());

  const supabase = createSupabasePublicClient();
  const [{ data }, { data: banner }] = await Promise.all([
    supabase.rpc("register_ad_click", {
      p_banner: id,
      p_count: countable,
      p_device: deviceFromUserAgent(request.headers.get("user-agent")),
      p_page: normalizePage(request.nextUrl.searchParams.get("p")),
    }),
    supabase
      .from("ad_banners")
      .select("advertiser_name, slot, starts_at")
      .eq("id", id)
      .maybeSingle<{ advertiser_name: string; slot: string; starts_at: string }>(),
  ]);

  const raw = typeof data === "string" && /^https?:\/\//i.test(data) ? data : null;
  // Sin los datos del banner (no debería pasar si el RPC devolvió destino) sale sin UTM.
  const target =
    raw && banner && isAdSlotId(banner.slot)
      ? withUtm(raw, { advertiser: banner.advertiser_name, slot: banner.slot, startsAt: banner.starts_at })
      : raw;
  // `Response.redirect` devuelve cabeceras inmutables: se arma a mano.
  return new Response(null, {
    status: 302,
    headers: {
      Location: target ?? home,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
