import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

import type { PanelAdBanner, AdSlotSetting } from "./panel";
import { AD_SLOT_IDS, AD_SLOT_SPECS, type AdSlotId } from "./types";

/**
 * Estadísticas del panel de Publicidad. Todo se calcula sobre agregados que
 * devuelve la base (`ad_stats_*`, con RLS de staff), nunca sobre filas sueltas.
 */

export const PERIODS = [7, 30, 90] as const;
export type PeriodDays = (typeof PERIODS)[number];

export type Totals = { views: number; clicks: number; ctr: number };
export type DailyPoint = { day: string; views: number; clicks: number };

export type SlotStat = Totals & { slot: AdSlotId; name: string; banners: number };
export type AdvertiserStat = Totals & {
  name: string;
  banners: number;
  slots: AdSlotId[];
  /** Porcentaje de las vistas de sus espacios que se llevó (share of voice). */
  share: number;
  daily: number[];
};
export type DeviceStat = Totals & { device: "mobile" | "desktop" };

export type Insight = { tone: "cyan" | "amber" | "neutral"; title: string; body: string };

export type Dashboard = {
  days: PeriodDays;
  from: string;
  to: string;
  totals: Totals;
  previous: Totals | null;
  daily: DailyPoint[];
  /** [lunes..domingo][0..23] */
  heatViews: number[][];
  heatClicks: number[][];
  devices: DeviceStat[];
  pages: { page: "home" | "article"; views: number; clicks: number }[];
  slots: SlotStat[];
  advertisers: AdvertiserStat[];
  byBanner: Record<string, Totals & { daily: number[] }>;
  insights: Insight[];
};

const DAY = 86_400_000;
const TZ = "America/Argentina/Salta";
const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
const ctrOf = (views: number, clicks: number) => (views > 0 ? clicks / views : 0);
const sumTotals = (rows: { views: number; clicks: number }[]): Totals => {
  const views = rows.reduce((s, r) => s + r.views, 0);
  const clicks = rows.reduce((s, r) => s + r.clicks, 0);
  return { views, clicks, ctr: ctrOf(views, clicks) };
};

export const WEEKDAYS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

const pct = (n: number) => `${Math.round(n * 100)} %`;
export const fmtCtr = (n: number) => `${(n * 100).toFixed(1).replace(".", ",")} %`;
const fmt = (n: number) => new Intl.NumberFormat("es-AR").format(Math.round(n));
const dateFmt = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", timeZone: TZ });

export function parsePeriod(value: string | undefined): PeriodDays {
  const n = Number(value);
  return (PERIODS as readonly number[]).includes(n) ? (n as PeriodDays) : 30;
}

export async function getDashboard(
  days: PeriodDays,
  banners: PanelAdBanner[],
  settings: AdSlotSetting[],
): Promise<Dashboard> {
  const now = new Date();
  const to = dayKey(now);
  const from = dayKey(new Date(now.getTime() - (days - 1) * DAY));
  const prevTo = dayKey(new Date(now.getTime() - days * DAY));
  const prevFrom = dayKey(new Date(now.getTime() - (2 * days - 1) * DAY));

  const supabase = await createSupabaseServerClient();
  const [dailyRes, heatRes, breakdownRes] = await Promise.all([
    supabase.rpc("ad_stats_daily", { p_from: prevFrom, p_to: to }).limit(10000),
    supabase.rpc("ad_stats_heatmap", { p_from: from, p_to: to }),
    supabase.rpc("ad_stats_breakdown", { p_from: from, p_to: to }).limit(10000),
  ]);

  type DailyRow = { day: string; banner_id: string; views: number; clicks: number };
  const dailyRows = ((dailyRes.data ?? []) as DailyRow[]).map((r) => ({ ...r, views: Number(r.views), clicks: Number(r.clicks) }));
  const current = dailyRows.filter((r) => r.day >= from);
  const prevRows = dailyRows.filter((r) => r.day <= prevTo);

  // Serie diaria con ceros en los días sin datos.
  const dayList = Array.from({ length: days }, (_, i) => dayKey(new Date(now.getTime() - (days - 1 - i) * DAY)));
  const byDay = new Map<string, { views: number; clicks: number }>();
  for (const r of current) {
    const e = byDay.get(r.day) ?? { views: 0, clicks: 0 };
    e.views += r.views;
    e.clicks += r.clicks;
    byDay.set(r.day, e);
  }
  const daily = dayList.map((day) => ({ day, ...(byDay.get(day) ?? { views: 0, clicks: 0 }) }));

  // Por banner
  const bannerById = new Map(banners.map((b) => [b.id, b]));
  const byBanner: Dashboard["byBanner"] = {};
  for (const b of banners) {
    const rows = current.filter((r) => r.banner_id === b.id);
    const dmap = new Map(rows.map((r) => [r.day, r.views]));
    byBanner[b.id] = { ...sumTotals(rows), daily: dayList.map((d) => dmap.get(d) ?? 0) };
  }

  const totals = sumTotals(current);
  // Hay período anterior comparable sólo si hay datos ahí.
  const previous = prevRows.length > 0 ? sumTotals(prevRows) : null;

  // Mapa de calor
  const heatViews = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  const heatClicks = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const r of (heatRes.data ?? []) as { dow: number; hour: number; views: number; clicks: number }[]) {
    heatViews[r.dow - 1][r.hour] = Number(r.views);
    heatClicks[r.dow - 1][r.hour] = Number(r.clicks);
  }

  // Dispositivo y página
  type Bd = { banner_id: string; device: "mobile" | "desktop"; page: string; views: number; clicks: number };
  const breakdown = ((breakdownRes.data ?? []) as Bd[]).map((r) => ({ ...r, views: Number(r.views), clicks: Number(r.clicks) }));
  const devices: DeviceStat[] = (["mobile", "desktop"] as const).map((device) => ({
    device,
    ...sumTotals(breakdown.filter((r) => r.device === device)),
  }));
  const pages = (["home", "article"] as const).map((page) => ({ page, ...sumTotals(breakdown.filter((r) => r.page === page)) }));

  // Por espacio
  const slots: SlotStat[] = AD_SLOT_IDS.map((slot) => {
    const ids = new Set(banners.filter((b) => b.slot === slot).map((b) => b.id));
    const rows = current.filter((r) => ids.has(r.banner_id));
    return {
      slot,
      name: AD_SLOT_SPECS[slot].name,
      banners: new Set(rows.filter((r) => r.views > 0).map((r) => r.banner_id)).size,
      ...sumTotals(rows),
    };
  });
  const slotViews = new Map(slots.map((s) => [s.slot, s.views]));

  // Por anunciante
  const advMap = new Map<string, { ids: Set<string>; slots: Set<AdSlotId> }>();
  for (const b of banners) {
    const e = advMap.get(b.advertiser_name) ?? { ids: new Set(), slots: new Set() };
    e.ids.add(b.id);
    e.slots.add(b.slot);
    advMap.set(b.advertiser_name, e);
  }
  const advertisers: AdvertiserStat[] = [...advMap.entries()]
    .map(([name, e]) => {
      const rows = current.filter((r) => e.ids.has(r.banner_id));
      const t = sumTotals(rows);
      const slotTotal = [...e.slots].reduce((s, slot) => s + (slotViews.get(slot) ?? 0), 0);
      const dmap = new Map<string, number>();
      for (const r of rows) dmap.set(r.day, (dmap.get(r.day) ?? 0) + r.views);
      return {
        name,
        banners: e.ids.size,
        slots: [...e.slots].sort(),
        share: slotTotal > 0 ? t.views / slotTotal : 0,
        daily: dayList.map((d) => dmap.get(d) ?? 0),
        ...t,
      };
    })
    .filter((a) => a.views > 0 || banners.some((b) => b.advertiser_name === a.name && b.lifecycle !== "expired"))
    .sort((a, b) => b.views - a.views);

  const insights = buildInsights({ days, totals, previous, heatViews, devices, slots, banners, settings, bannerById });

  return { days, from, to, totals, previous, daily, heatViews, heatClicks, devices, pages, slots, advertisers, byBanner, insights };
}

// ---------------------------------------------------------------------------
// Ocupación
// ---------------------------------------------------------------------------

export type OccupancyBar = { id: string; advertiser: string; start: number; end: number; lifecycle: PanelAdBanner["lifecycle"] };
export type OccupancyRow = {
  slot: AdSlotId;
  name: string;
  mode: "exclusive" | "shared";
  max: number;
  bars: OccupancyBar[];
  /** Por día: cuántos banners activos tiene. */
  load: number[];
  freeDays: number;
};

/** Ventana: 7 días atrás → 60 días adelante. `start`/`end` en índices de día. */
export function getOccupancy(banners: PanelAdBanner[], settings: AdSlotSetting[], back = 7, ahead = 60) {
  const today = new Date(`${dayKey(new Date())}T00:00:00-03:00`).getTime();
  const total = back + ahead;
  const idx = (iso: string) => Math.floor((Date.parse(iso) - today) / DAY) + back;
  const days = Array.from({ length: total }, (_, i) => dayKey(new Date(today + (i - back) * DAY + 12 * 3600_000)));

  const rows: OccupancyRow[] = AD_SLOT_IDS.map((slot) => {
    const setting = settings.find((s) => s.slot === slot);
    const max = setting?.mode === "exclusive" ? 1 : (setting?.max_items ?? 3);
    const bars = banners
      .filter((b) => b.slot === slot && b.status === "active")
      .map((b) => ({ id: b.id, advertiser: b.advertiser_name, start: Math.max(0, idx(b.starts_at)), end: Math.min(total, idx(b.ends_at) + 1), lifecycle: b.lifecycle }))
      .filter((b) => b.end > 0 && b.start < total && b.end > b.start)
      .sort((a, b) => a.start - b.start);
    const load = days.map((_, i) => bars.filter((b) => i >= b.start && i < b.end).length);
    const freeDays = load.slice(back).filter((n) => n < max).length;
    return { slot, name: AD_SLOT_SPECS[slot].name, mode: setting?.mode ?? "shared", max, bars, load, freeDays };
  });
  return { rows, days, back, total };
}

// ---------------------------------------------------------------------------
// Lecturas automáticas: lo que Nico tiene que saber sin mirar los gráficos.
// ---------------------------------------------------------------------------

function buildInsights(input: {
  days: number;
  totals: Totals;
  previous: Totals | null;
  heatViews: number[][];
  devices: DeviceStat[];
  slots: SlotStat[];
  banners: PanelAdBanner[];
  settings: AdSlotSetting[];
  bannerById: Map<string, PanelAdBanner>;
}): Insight[] {
  const out: Insight[] = [];
  const { totals, previous, heatViews, devices, slots } = input;

  if (previous && previous.views > 0) {
    const growth = totals.views / previous.views - 1;
    out.push({
      tone: growth >= 0 ? "cyan" : "amber",
      title: `${growth >= 0 ? "+" : ""}${Math.round(growth * 100)} % impresiones`,
      body: `vs. ${input.days} días anteriores · ${fmt(previous.views)} → ${fmt(totals.views)}`,
    });
  }

  let best = { d: 0, h: 0, v: -1 };
  heatViews.forEach((row, d) => row.forEach((v, h) => { if (v > best.v) best = { d, h, v }; }));
  if (best.v > 0) {
    out.push({
      tone: "neutral",
      title: `Pico de audiencia: ${WEEKDAYS[best.d]} ${best.h} h`,
      body: `${fmt(best.v)} impresiones en esa franja horaria`,
    });
  }

  const ranked = slots.filter((s) => s.views > 200).sort((a, b) => b.ctr - a.ctr);
  if (ranked.length >= 2) {
    const top = ranked[0], low = ranked[ranked.length - 1];
    const x = low.ctr > 0 ? top.ctr / low.ctr : 0;
    out.push({
      tone: "amber",
      title: `${top.name}: CTR ${x.toFixed(1).replace(".", ",")}× sobre ${low.name}`,
      body: `${fmtCtr(top.ctr)} vs. ${fmtCtr(low.ctr)}`,
    });
  }

  const mobile = devices.find((d) => d.device === "mobile");
  if (mobile && totals.views > 0) {
    const share = mobile.views / totals.views;
    const noMobile = input.banners.filter((b) => b.lifecycle === "active" && AD_SLOT_SPECS[b.slot].mobile && !b.image_path_mobile).length;
    out.push({
      tone: "cyan",
      title: `${pct(share)} mobile`,
      body: noMobile > 0
        ? `${noMobile} campaña${noMobile === 1 ? "" : "s"} activa${noMobile === 1 ? "" : "s"} sin creatividad mobile`
        : `de ${fmt(totals.views)} impresiones · todas las campañas con creatividad mobile`,
    });
  }

  const occ = getOccupancy(input.banners, input.settings);
  const free = occ.rows.filter((r) => r.load.slice(occ.back, occ.back + 30).some((n) => n < r.max));
  if (free.length > 0) {
    const first = free[0];
    const i = first.load.slice(occ.back).findIndex((n) => n < first.max);
    out.push({
      tone: "neutral",
      title: `Disponibilidad: ${free.length}/${AD_SLOT_IDS.length} espacios`,
      body: `${first.name} libre desde el ${dateFmt.format(new Date(Date.now() + i * DAY))}`,
    });
  }

  return out.slice(0, 5);
}

// ---------------------------------------------------------------------------
// Reporte por anunciante
// ---------------------------------------------------------------------------

export type AdvertiserReport = {
  name: string;
  days: PeriodDays;
  from: string;
  to: string;
  totals: Totals;
  daily: DailyPoint[];
  devices: DeviceStat[];
  pages: { page: "home" | "article"; views: number; clicks: number }[];
  banners: (Totals & { banner: PanelAdBanner })[];
  share: number;
  daysOnAir: number;
};

export async function getAdvertiserReport(
  days: PeriodDays,
  allBanners: PanelAdBanner[],
  name: string,
  dash: Dashboard,
): Promise<AdvertiserReport | null> {
  const banners = allBanners.filter((b) => b.advertiser_name === name);
  if (banners.length === 0) return null;
  const ids = new Set(banners.map((b) => b.id));

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("ad_stats_breakdown", { p_from: dash.from, p_to: dash.to }).limit(10000);
  type Bd = { banner_id: string; device: "mobile" | "desktop"; page: string; views: number; clicks: number };
  const bd = ((data ?? []) as Bd[]).filter((r) => ids.has(r.banner_id)).map((r) => ({ ...r, views: Number(r.views), clicks: Number(r.clicks) }));

  const perBanner = banners.map((b) => ({ banner: b, ...(dash.byBanner[b.id] ?? { views: 0, clicks: 0, ctr: 0 }) }));
  const dailyViews = dash.daily.map((d, i) => ({
    day: d.day,
    views: banners.reduce((s, b) => s + (dash.byBanner[b.id]?.daily[i] ?? 0), 0),
    clicks: 0,
  }));
  // Clics diarios: hace falta la serie por banner; se pide aparte (agregada).
  const { data: dd } = await supabase.rpc("ad_stats_daily", { p_from: dash.from, p_to: dash.to }).limit(10000);
  const clicksByDay = new Map<string, number>();
  for (const r of (dd ?? []) as { day: string; banner_id: string; clicks: number }[]) {
    if (ids.has(r.banner_id)) clicksByDay.set(r.day, (clicksByDay.get(r.day) ?? 0) + Number(r.clicks));
  }
  for (const p of dailyViews) p.clicks = clicksByDay.get(p.day) ?? 0;

  const adv = dash.advertisers.find((a) => a.name === name);
  return {
    name,
    days,
    from: dash.from,
    to: dash.to,
    totals: sumTotals(perBanner),
    daily: dailyViews,
    devices: (["mobile", "desktop"] as const).map((device) => ({ device, ...sumTotals(bd.filter((r) => r.device === device)) })),
    pages: (["home", "article"] as const).map((page) => ({ page, ...sumTotals(bd.filter((r) => r.page === page)) })),
    banners: perBanner,
    share: adv?.share ?? 0,
    daysOnAir: dailyViews.filter((d) => d.views > 0).length,
  };
}

/**
 * Días en que hubo al menos una campaña activa del anunciante dentro del
 * período, por fechas (no depende de las métricas). Para el comprobante.
 */
export function countDaysPublished(banners: PanelAdBanner[], from: string, to: string, now = Date.now()) {
  const start = Date.parse(`${from}T00:00:00-03:00`);
  const end = Math.min(Date.parse(`${to}T23:59:59-03:00`), now);
  const days = new Set<string>();
  for (const b of banners) {
    if (b.status !== "active") continue;
    const a = Math.max(Date.parse(b.starts_at), start);
    const z = Math.min(Date.parse(b.ends_at), end);
    for (let t = a; t <= z; t += DAY) days.add(dayKey(new Date(t)));
  }
  return days.size;
}
