import "server-only";

import { createSupabasePublicClient } from "@/lib/supabase/server";
import { supabaseUrl } from "@/lib/supabase/env";

import { emptyAdsBySlot, isAdSlotId, type AdBanner, type AdKind, type AdsBySlot } from "./types";

export const ADS_BUCKET = "killa-comercial";

export type AdBannerRow = {
  id: string;
  slot: string;
  advertiser_name: string;
  kind: AdKind;
  image_path: string;
  image_width: number;
  image_height: number;
  image_path_mobile: string | null;
  mobile_width: number | null;
  mobile_height: number | null;
  alt: string;
  destination_url: string;
  title: string | null;
  excerpt: string | null;
  starts_at: string;
  ends_at: string;
  status: "active" | "paused";
  created_at: string;
  updated_at: string;
};

export const AD_BANNER_COLUMNS =
  "id, slot, advertiser_name, kind, image_path, image_width, image_height, image_path_mobile, mobile_width, mobile_height, alt, destination_url, title, excerpt, starts_at, ends_at, status, created_at, updated_at";

export function adImageUrl(path: string) {
  return `${supabaseUrl()}/storage/v1/object/public/${ADS_BUCKET}/${path}`;
}

export function toPublicBanner(row: AdBannerRow): AdBanner | null {
  if (!isAdSlotId(row.slot)) return null;
  return {
    id: row.id,
    slot: row.slot,
    advertiser: row.advertiser_name,
    kind: row.kind,
    src: adImageUrl(row.image_path),
    width: row.image_width,
    height: row.image_height,
    srcMobile: row.image_path_mobile ? adImageUrl(row.image_path_mobile) : null,
    mobileWidth: row.mobile_width,
    mobileHeight: row.mobile_height,
    alt: row.alt,
    href: `/tv/r/${row.id}`,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    title: row.title,
    excerpt: row.excerpt,
  };
}

/**
 * Banners activos y no vencidos, agrupados por espacio. Una sola consulta por
 * página. Si la tabla no existe (producción antes de la migración) o la base
 * falla, devuelve todo vacío: la publicidad nunca rompe una página.
 *
 * La RLS ya limita al público a `status = 'active' and ends_at > now()`. Los
 * programados vienen igual y el navegador los muestra cuando empiezan.
 */
export async function getLiveAds(): Promise<AdsBySlot> {
  const result = emptyAdsBySlot();
  try {
    const supabase = createSupabasePublicClient();
    const { data, error } = await supabase
      .from("ad_banners")
      .select(AD_BANNER_COLUMNS)
      .eq("status", "active")
      .gt("ends_at", new Date().toISOString())
      .order("starts_at", { ascending: true })
      .returns<AdBannerRow[]>();

    if (error || !data) return result;

    for (const row of data) {
      const banner = toPublicBanner(row);
      if (banner) result[banner.slot].push(banner);
    }
  } catch {
    /* sin publicidad */
  }
  return result;
}
