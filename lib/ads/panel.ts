import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

import { AD_BANNER_COLUMNS, adImageUrl, type AdBannerRow } from "./queries";
import { adLifecycle, isAdSlotId, type AdLifecycle, type AdSlotId, type AdSlotMode } from "./types";

export type PanelAdBanner = AdBannerRow & {
  slot: AdSlotId;
  lifecycle: AdLifecycle;
  imageUrl: string;
  mobileImageUrl: string | null;
  clicksTotal: number;
  clicks30: number;
  views30: number;
  /** Impresiones de los últimos 30 días, del más viejo al de hoy. */
  dailyViews: number[];
  /** Clics de los últimos 30 días, del más viejo al de hoy. */
  daily: number[];
};

export type AdSlotSetting = { slot: AdSlotId; mode: AdSlotMode; max_items: number };

const DAY = 24 * 60 * 60 * 1000;

function dayKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Salta" }).format(date);
}

/** Últimos 30 días (incluido hoy) como `YYYY-MM-DD`, hora de Salta. */
export function last30Days(now = new Date()) {
  return Array.from({ length: 30 }, (_, i) => dayKey(new Date(now.getTime() - (29 - i) * DAY)));
}

export async function listPanelAds(): Promise<{ banners: PanelAdBanner[]; settings: AdSlotSetting[]; missingTables: boolean }> {
  const supabase = await createSupabaseServerClient();

  const days = last30Days();
  const [bannersRes, settingsRes, clicksRes] = await Promise.all([
    supabase.from("ad_banners").select(AD_BANNER_COLUMNS).order("created_at", { ascending: false }).returns<AdBannerRow[]>(),
    supabase.from("ad_slot_settings").select("slot, mode, max_items").order("slot").returns<AdSlotSetting[]>(),
    // Desde siempre (para el total) — agregado por día y banner en la base.
    supabase.rpc("ad_stats_daily", { p_from: "2000-01-01", p_to: days[29] }).limit(20000),
  ]);

  if (bannersRes.error || settingsRes.error) {
    return { banners: [], settings: [], missingTables: true };
  }

  const firstDay = days[0];
  const clicksByBanner = new Map<string, { total: number; byDay: Map<string, number>; viewsByDay: Map<string, number> }>();
  for (const row of (clicksRes.data ?? []) as { banner_id: string; day: string; clicks: number; views: number }[]) {
    const entry = clicksByBanner.get(row.banner_id) ?? { total: 0, byDay: new Map(), viewsByDay: new Map() };
    entry.total += Number(row.clicks);
    entry.byDay.set(row.day, (entry.byDay.get(row.day) ?? 0) + Number(row.clicks));
    entry.viewsByDay.set(row.day, (entry.viewsByDay.get(row.day) ?? 0) + Number(row.views));
    clicksByBanner.set(row.banner_id, entry);
  }

  const banners = (bannersRes.data ?? [])
    .filter((row): row is AdBannerRow & { slot: AdSlotId } => isAdSlotId(row.slot))
    .map((row) => {
      const clicks = clicksByBanner.get(row.id);
      const daily = days.map((d) => clicks?.byDay.get(d) ?? 0);
      return {
        ...row,
        lifecycle: adLifecycle(row.status, row.starts_at, row.ends_at),
        imageUrl: adImageUrl(row.image_path),
        mobileImageUrl: row.image_path_mobile ? adImageUrl(row.image_path_mobile) : null,
        clicksTotal: clicks?.total ?? 0,
        clicks30: [...(clicks?.byDay.entries() ?? [])].filter(([d]) => d >= firstDay).reduce((s, [, c]) => s + c, 0),
        daily,
        dailyViews: days.map((d) => clicks?.viewsByDay.get(d) ?? 0),
        views30: [...(clicks?.viewsByDay.entries() ?? [])].filter(([d]) => d >= firstDay).reduce((s, [, v]) => s + v, 0),
      };
    });

  return { banners, settings: settingsRes.data ?? [], missingTables: false };
}

export async function getPanelAd(id: string): Promise<AdBannerRow | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("ad_banners").select(AD_BANNER_COLUMNS).eq("id", id).maybeSingle<AdBannerRow>();
  return data ?? null;
}
