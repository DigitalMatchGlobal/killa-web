import Link from "next/link";
import {
  BarChart3,
  CalendarDays,
  ArrowLeft,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  LayoutTemplate,
  Plus,
  Ruler,
} from "lucide-react";
import { clsx } from "clsx";

import { CampaignsList } from "@/components/panel/ads/campaigns-list";
import { InfoTip } from "@/components/panel/ads/info-tip";
import { DashboardView } from "@/components/panel/ads/dashboard-view";
import { OccupancyView } from "@/components/panel/ads/occupancy-view";
import { SlotOccupants } from "@/components/panel/ads/slot-occupants";
import { SlotDiagram } from "@/components/panel/ads/slot-diagram";
import { SpecsShare } from "@/components/panel/ads/specs-share";
import { PanelHeader } from "@/components/panel/panel-header";
import { saveSlotSettingAction } from "@/lib/ads/actions";
import { listPanelAds } from "@/lib/ads/panel";
import { getDashboard, getOccupancy, parsePeriod } from "@/lib/ads/stats";
import {
  AD_SLOT_IDS,
  AD_SLOT_SPECS,
  type AdSlotId,
} from "@/lib/ads/types";
import { requireEditorialStaff } from "@/lib/editorial/auth";

export const dynamic = "force-dynamic";

/*
 * La ruta es `/tv/panel/comercial` y NO `/tv/panel/publicidad` a propósito: los
 * bloqueadores de anuncios (uBlock, AdBlock, listas en castellano) bloquean
 * cualquier archivo cuya URL contenga "publicidad", "ads" o "banner", y el
 * panel no cargaba (`net::ERR_BLOCKED_BY_CLIENT`). Lo mismo con el bucket
 * (`killa-comercial`). Ojo al nombrar rutas o archivos nuevos de esta sección.
 */

const VIEWS = [
  { value: "resumen", label: "Resumen", icon: BarChart3 },
  { value: "avisos", label: "Campañas", icon: LayoutTemplate },
  { value: "ocupacion", label: "Inventario", icon: CalendarDays },
  { value: "espacios", label: "Espacios", icon: CalendarRange },
  { value: "medidas", label: "Especificaciones", icon: Ruler },
] as const;
type View = (typeof VIEWS)[number]["value"];

export default async function AdsPanelPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string; espacio?: string; estado?: string; guardado?: string; error?: string; periodo?: string }>;
}) {
  const profile = await requireEditorialStaff();
  const params = await searchParams;
  const view: View = VIEWS.some((v) => v.value === params.vista) ? (params.vista as View) : params.espacio || params.estado ? "avisos" : "resumen";
  const slotFilter = AD_SLOT_IDS.find((s) => s === params.espacio) ?? null;

  const { banners, settings, missingTables } = await listPanelAds();
  // Estado: por defecto las vigentes (activas, pausadas y programadas); las
  // finalizadas aparte, para que la lista diaria no crezca sin fin.
  const statusFilter = params.estado === "finalizadas" || params.estado === "todas" ? params.estado : "vigentes";
  const ORDER: Record<string, number> = { active: 0, paused: 1, scheduled: 2, expired: 3 };
  const bySlot = slotFilter ? banners.filter((b) => b.slot === slotFilter) : banners;
  const counts = {
    vigentes: bySlot.filter((b) => b.lifecycle !== "expired").length,
    finalizadas: bySlot.filter((b) => b.lifecycle === "expired").length,
    todas: bySlot.length,
  };
  const visible = bySlot
    .filter((b) => (statusFilter === "todas" ? true : statusFilter === "finalizadas" ? b.lifecycle === "expired" : b.lifecycle !== "expired"))
    .sort((a, b) =>
      ORDER[a.lifecycle] - ORDER[b.lifecycle] ||
      (a.lifecycle === "expired" ? Date.parse(b.ends_at) - Date.parse(a.ends_at) : Date.parse(a.ends_at) - Date.parse(b.ends_at)),
    );
  const listHref = (estado: string, espacio: string | null) => {
    const q = new URLSearchParams({ vista: "avisos" });
    if (estado !== "vigentes") q.set("estado", estado);
    if (espacio) q.set("espacio", espacio);
    return `/tv/panel/comercial?${q}`;
  };
  const days = parsePeriod(params.periodo);
  const dash = view === "resumen" && !missingTables ? await getDashboard(days, banners, settings) : null;
  const occupancy = getOccupancy(banners, settings);
  const freeSlots = occupancy.rows.filter((r) => r.load.slice(occupancy.back, occupancy.back + 30).some((n) => n < r.max)).length;

  return (
    <>
      <PanelHeader profile={profile} />

      <main className="shell py-7 sm:py-10">
        <Link href="/tv/panel" className="inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-sand">
          <ArrowLeft size={15} aria-hidden />
          Noticias
        </Link>

        <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <h1 className="display text-[clamp(2rem,7vw,3.4rem)]">Publicidad</h1>
          <Link href="/tv/panel/comercial/nuevo" className="btn btn-primary">
            <Plus size={17} aria-hidden />
            Nueva campaña
          </Link>
        </div>

        {params.guardado ? (
          <p className="mt-6 flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 size={16} aria-hidden />
            Campaña guardada.
          </p>
        ) : null}
        {params.error ? (
          <p className="mt-6 rounded-xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">
            {params.error}
          </p>
        ) : null}

        {missingTables ? (
          <p className="mt-8 rounded-2xl border border-dashed border-line-strong p-6 text-sm text-fg-muted">
            La base todavía no tiene las tablas de publicidad (falta aplicar la migración
            <code className="mx-1 font-mono text-xs">20261205120000_publicidad_banners</code>).
          </p>
        ) : null}



        <nav className="mt-8 flex gap-1 overflow-x-auto border-b border-line" aria-label="Secciones">
          {VIEWS.map(({ value, label, icon: Icon }) => (
            <Link
              key={value}
              href={value === "resumen" ? "/tv/panel/comercial" : `/tv/panel/comercial?vista=${value}`}
              aria-current={view === value ? "page" : undefined}
              className={clsx(
                "-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-semibold transition-colors",
                view === value ? "border-sand text-fg" : "border-transparent text-fg-muted hover:text-fg",
              )}
            >
              <Icon size={15} aria-hidden />
              {label}
            </Link>
          ))}
        </nav>

        {view === "resumen" && dash ? <DashboardView dash={dash} banners={banners} freeSlots={freeSlots} /> : null}

        {view === "ocupacion" ? <OccupancyView rows={occupancy.rows} days={occupancy.days} back={occupancy.back} /> : null}

        {view === "avisos" ? (
          <section className="mt-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex rounded-full border border-line p-1 self-start" role="group" aria-label="Estado">
                {(["vigentes", "finalizadas", "todas"] as const).map((e) => (
                  <Link
                    key={e}
                    href={listHref(e, slotFilter)}
                    aria-current={statusFilter === e ? "true" : undefined}
                    className={clsx(
                      "rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors",
                      statusFilter === e ? "bg-sand/15 text-sand" : "text-fg-muted hover:text-fg",
                    )}
                  >
                    {e} <span className="font-normal text-fg-faint">{counts[e]}</span>
                  </Link>
                ))}
              </div>
              <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1 lg:mx-0 lg:px-0 lg:pb-0">
                <Link
                  href={listHref(statusFilter, null)}
                  className={clsx(
                    "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold",
                    !slotFilter ? "border-sand bg-sand/10 text-sand" : "border-line text-fg-muted hover:text-fg",
                  )}
                >
                  Todos los espacios
                </Link>
                {AD_SLOT_IDS.map((s) => (
                  <Link
                    key={s}
                    href={listHref(statusFilter, s)}
                    className={clsx(
                      "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold",
                      slotFilter === s ? "border-sand bg-sand/10 text-sand" : "border-line text-fg-muted hover:text-fg",
                    )}
                  >
                    {s} · {AD_SLOT_SPECS[s].name}
                  </Link>
                ))}
              </div>
            </div>

            <div className="mt-4">
              {visible.length > 0 ? (
                <CampaignsList banners={visible} />
              ) : !missingTables ? (
                <div className="grid place-items-center rounded-2xl border border-dashed border-line-strong px-6 py-14 text-center">
                  <p className="font-display text-lg font-semibold">Sin campañas{slotFilter ? " en este espacio" : ""}</p>
                  <p className="mt-2 max-w-sm text-sm text-fg-muted">
                    Los espacios sin campañas activas no se muestran en el sitio.
                  </p>
                  <Link href="/tv/panel/comercial/nuevo" className="btn btn-primary mt-5">
                    <Plus size={17} aria-hidden />
                    Nueva campaña
                  </Link>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        {view === "espacios" ? (
          <section className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {AD_SLOT_IDS.map((s) => {
              const spec = AD_SLOT_SPECS[s];
              const setting = settings.find((x) => x.slot === s);
              const here = banners.filter((b) => b.slot === s);
              const activeHere = here.filter((b) => b.lifecycle === "active").length;
              return (
                <article key={s} className="card flex flex-col p-5">
                  <SlotDiagram slot={s} className="rounded-lg ring-1 ring-line" />
                  <h3 className="mt-4 font-display text-lg font-semibold">
                    {s} · {spec.name}
                  </h3>
                  <p className="mt-1 text-sm text-fg-muted">{spec.where}</p>
                  <div className="mt-4 border-t border-line pt-3">
                    <p className="font-mono text-[0.6rem] uppercase tracking-[0.12em] text-fg-faint">
                      En el aire · {activeHere} de {setting?.mode === "exclusive" ? 1 : (setting?.max_items ?? 3)}
                    </p>
                    <SlotOccupants slot={s} banners={here} />
                  </div>
                  <form action={saveSlotSettingAction} className="mt-auto space-y-3 border-t border-line pt-4">
                    <input type="hidden" name="slot" value={s} />
                    <fieldset className="grid grid-cols-2 gap-2">
                      <legend className="col-span-2 mb-1 flex items-center gap-1 text-xs text-fg-faint">Modo <InfoTip term="modoEspacio" /></legend>
                      {(["exclusive", "shared"] as const).map((mode) => (
                        <label
                          key={mode}
                          className="flex cursor-pointer items-center gap-2 rounded-xl border border-line px-3 py-2.5 text-sm has-[:checked]:border-sand has-[:checked]:bg-sand/10"
                        >
                          <input type="radio" name="mode" value={mode} defaultChecked={setting?.mode === mode} className="accent-[rgb(var(--sand))]" />
                          {mode === "exclusive" ? "Exclusivo" : "Compartido"}
                        </label>
                      ))}
                    </fieldset>
                    <label className="flex items-center justify-between gap-3 text-sm text-fg-muted">
                      Máx. en rotación
                      <span className="relative">
                        <select
                          name="max_items"
                          defaultValue={String(setting?.max_items ?? 3)}
                          className="h-10 w-[4.5rem] appearance-none rounded-xl border border-line bg-midnight bg-none pl-4 pr-8 text-sm leading-none text-fg tabular-nums"
                        >
                          {[2, 3, 4, 5, 6].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                        <ChevronDown size={15} aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-fg-faint" />
                      </span>
                    </label>
                    <button type="submit" className="btn btn-ghost min-h-10 w-full text-sm">
                      Guardar
                    </button>
                  </form>
                </article>
              );
            })}
          </section>
        ) : null}

        {view === "medidas" ? <DesignerSheet /> : null}
      </main>
    </>
  );
}

function sizeLabel(spec: (typeof AD_SLOT_SPECS)[AdSlotId], which: "desktop" | "mobile") {
  const s = which === "mobile" ? spec.mobile : spec.desktop;
  if (!s) return "—";
  return `${s.width} × ${s.height} px`;
}

/** Hoja de medidas para el diseñador de los anunciantes (spec §10). */
function DesignerSheet() {
  return (
    <section className="mt-6">
      <div className="card mb-4 flex flex-col gap-4 border-sand/30 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h2 className="font-display text-xl font-semibold">Ficha técnica</h2>
          <p className="mt-1 font-mono text-[0.62rem] uppercase tracking-[0.12em] text-fg-faint">PDF · A4</p>
        </div>
        <SpecsShare />
      </div>

      <div className="card p-5 sm:p-6">
        <h2 className="font-display text-xl font-semibold">Requisitos generales</h2>
        <dl className="mt-4 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          {[
            ["Formatos", "JPG, PNG, WebP, GIF animado"],
            ["Resolución", "2× la medida (ej. 1940 × 180 para 970 × 90)"],
            ["Peso máximo", "2 MB · GIF animado 500 KB"],
            ["Zona segura", "10 px por borde"],
            ["Texto", "Legible a 320 px de ancho"],
            ["Video", "No se reproduce; admite URL de destino a YouTube"],
          ].map(([k, v]) => (
            <div key={k} className="flex gap-3 border-b border-line/60 pb-2">
              <dt className="w-28 shrink-0 text-fg-faint">{k}</dt>
              <dd className="text-fg">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {AD_SLOT_IDS.map((s) => {
          const spec = AD_SLOT_SPECS[s];
          return (
            <article key={s} className="card p-5">
              <SlotDiagram slot={s} className="rounded-lg ring-1 ring-line" />
              <h3 className="mt-4 font-display text-lg font-semibold">
                {s} · {spec.name}
              </h3>
              <p className="mt-1 text-sm text-fg-muted">
                <span className="text-fg-faint">Desktop:</span> {spec.where}
                <br />
                <span className="text-fg-faint">Mobile:</span> {spec.mobileWhere}
              </p>
              <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4">
                <div>
                  <dt className="font-mono text-[0.58rem] uppercase tracking-[0.12em] text-fg-faint">Desktop</dt>
                  <dd className="mt-1 font-display text-base font-semibold">{sizeLabel(spec, "desktop")}</dd>
                </div>
                <div>
                  <dt className="font-mono text-[0.58rem] uppercase tracking-[0.12em] text-fg-faint">Mobile</dt>
                  <dd className="mt-1 font-display text-base font-semibold">
                    {spec.mobile ? sizeLabel(spec, "mobile") : "Ídem desktop"}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-fg-faint">{spec.mobileNote}</p>
              {spec.isSponsored ? (
                <p className="mt-2 text-xs text-fg-faint">Incluye título (máx. 140 caracteres) y bajada.</p>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}
