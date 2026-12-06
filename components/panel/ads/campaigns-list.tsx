import Link from "next/link";
import { AlertTriangle, MoreHorizontal, Pause, Pencil, Play, Trash2 } from "lucide-react";
import { clsx } from "clsx";

import { deleteAdBannerAction, setAdStatusAction } from "@/lib/ads/actions";
import { fmtNum, fmtPct } from "@/lib/ads/format";
import type { PanelAdBanner } from "@/lib/ads/panel";
import { AD_SLOT_SPECS, LIFECYCLE_LABELS, type AdLifecycle } from "@/lib/ads/types";

import { Spark } from "./charts";
import { ConfirmSubmit } from "./confirm-submit";
import { InfoTip } from "./info-tip";

/**
 * Lista de campañas, compacta: una fila por campaña. Tabla en escritorio,
 * filas de dos líneas en celular. Las acciones son íconos (con nombre accesible).
 */

const LIFECYCLE_STYLE: Record<AdLifecycle, string> = {
  active: "border-emerald-400/40 bg-emerald-400/10 text-emerald-600 dark:text-emerald-300",
  scheduled: "border-cyan/40 bg-cyan/10 text-cyan",
  paused: "border-amber-400/40 bg-amber-400/10 text-amber-700 dark:text-amber-300",
  expired: "border-line-strong bg-surface text-fg-faint",
};

const dateFmt = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", timeZone: "America/Argentina/Salta" });
const range = (b: PanelAdBanner) => `${dateFmt.format(new Date(b.starts_at))} – ${dateFmt.format(new Date(b.ends_at))}`;
const daysLeft = (b: PanelAdBanner) => Math.ceil((Date.parse(b.ends_at) - Date.now()) / 86_400_000);

function warning(b: PanelAdBanner): string | null {
  if (AD_SLOT_SPECS[b.slot].mobile && !b.image_path_mobile && b.lifecycle !== "expired") return "Sin creatividad mobile";
  const left = daysLeft(b);
  if (b.lifecycle === "active" && left <= 7) return `Vence en ${left} d`;
  return null;
}

function Status({ b }: { b: PanelAdBanner }) {
  return (
    <span className={clsx("inline-flex rounded-full border px-2 py-0.5 font-mono text-[0.55rem] uppercase tracking-[0.1em]", LIFECYCLE_STYLE[b.lifecycle])}>
      {LIFECYCLE_LABELS[b.lifecycle]}
    </span>
  );
}

export function Thumb({ b, className }: { b: PanelAdBanner; className?: string }) {
  // La pieza se ve entera (contain), nunca recortada. Las franjas de 970×90 en un cuadro
  // chico quedan como una línea, así que se usa la versión mobile cuando existe: 320×100
  // para Cabecera y Entre secciones, 300×250 para la Torre (300×600 sería un palito).
  const src = b.mobileImageUrl ?? b.imageUrl;
  return (
    <span className={clsx("relative block shrink-0 overflow-hidden rounded-md bg-midnight ring-1 ring-line", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- miniatura del panel, ya optimizada */}
      <img src={src} alt="" loading="lazy" className="absolute inset-0 size-full object-contain p-0.5" />
    </span>
  );
}

const iconBtn =
  "grid size-9 place-items-center rounded-full border border-transparent text-fg-muted transition-colors hover:border-line hover:bg-surface hover:text-fg";

function Actions({ b }: { b: PanelAdBanner }) {
  const paused = b.status !== "active";
  return (
    <div className="flex items-center justify-end gap-0.5">
      <Link href={`/tv/panel/comercial/${b.id}`} className={iconBtn} aria-label={`Editar ${b.advertiser_name}`} title="Editar">
        <Pencil size={15} aria-hidden />
      </Link>
      {b.lifecycle !== "expired" ? (
        <form action={setAdStatusAction}>
          <input type="hidden" name="id" value={b.id} />
          <input type="hidden" name="status" value={paused ? "active" : "paused"} />
          <button type="submit" className={iconBtn} aria-label={paused ? "Reactivar" : "Pausar"} title={paused ? "Reactivar" : "Pausar"}>
            {paused ? <Play size={15} aria-hidden /> : <Pause size={15} aria-hidden />}
          </button>
        </form>
      ) : null}
      <form action={deleteAdBannerAction}>
        <input type="hidden" name="id" value={b.id} />
        <ConfirmSubmit
          message={`¿Eliminar la campaña de ${b.advertiser_name}? Se borran también sus métricas.`}
          className={clsx(iconBtn, "hover:text-red-500")}
          ariaLabel="Eliminar"
        >
          <Trash2 size={15} aria-hidden />
        </ConfirmSubmit>
      </form>
    </div>
  );
}

/** Celular: las tres acciones en un menú "⋯" (sin JS: <details>). */
function MobileMenu({ b }: { b: PanelAdBanner }) {
  const paused = b.status !== "active";
  const item = "flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm hover:bg-surface";
  return (
    <details className="group relative">
      <summary className={clsx(iconBtn, "list-none [&::-webkit-details-marker]:hidden")} aria-label={`Acciones de ${b.advertiser_name}`}>
        <MoreHorizontal size={18} aria-hidden />
      </summary>
      <div className="absolute right-0 top-10 z-20 w-44 overflow-hidden rounded-xl border border-line-strong bg-midnight shadow-2xl">
        <Link href={`/tv/panel/comercial/${b.id}`} className={item}>
          <Pencil size={15} aria-hidden /> Editar
        </Link>
        {b.lifecycle !== "expired" ? (
          <form action={setAdStatusAction}>
            <input type="hidden" name="id" value={b.id} />
            <input type="hidden" name="status" value={paused ? "active" : "paused"} />
            <button type="submit" className={item}>
              {paused ? <Play size={15} aria-hidden /> : <Pause size={15} aria-hidden />}
              {paused ? "Reactivar" : "Pausar"}
            </button>
          </form>
        ) : null}
        <form action={deleteAdBannerAction} className="border-t border-line">
          <input type="hidden" name="id" value={b.id} />
          <ConfirmSubmit message={`¿Eliminar la campaña de ${b.advertiser_name}? Se borran también sus métricas.`} className={clsx(item, "text-red-600 dark:text-red-300")}>
            <Trash2 size={15} aria-hidden /> Eliminar
          </ConfirmSubmit>
        </form>
      </div>
    </details>
  );
}

export function CampaignsList({ banners }: { banners: PanelAdBanner[] }) {
  return (
    <div className="card overflow-hidden">
      {/* Escritorio: tabla */}
      <table className="hidden w-full text-sm md:table">
        <thead>
          <tr className="border-b border-line text-left font-mono text-[0.58rem] uppercase tracking-[0.12em] text-fg-faint">
            <th className="py-2.5 pl-4 pr-2 font-normal">Campaña</th>
            <th className="px-2 py-2.5 font-normal">Espacio</th>
            <th className="px-2 py-2.5 font-normal">Estado</th>
            <th className="px-2 py-2.5 font-normal"><span className="inline-flex items-center gap-0.5">Vigencia <InfoTip term="vigencia" /></span></th>
            <th className="whitespace-nowrap px-2 py-2.5 text-right font-normal"><span className="inline-flex items-center gap-0.5">Impr. 30 d <InfoTip term="impresiones" /></span></th>
            <th className="px-2 py-2.5 text-right font-normal"><span className="inline-flex items-center gap-0.5">Clics <InfoTip term="clics" /></span></th>
            <th className="px-2 py-2.5 text-right font-normal"><span className="inline-flex items-center gap-0.5">CTR <InfoTip term="ctr" /></span></th>
            <th className="hidden w-24 px-2 py-2.5 font-normal xl:table-cell">Tendencia</th>
            <th className="py-2.5 pl-2 pr-3" aria-label="Acciones" />
          </tr>
        </thead>
        <tbody>
          {banners.map((b) => {
            const warn = warning(b);
            return (
              <tr key={b.id} className={clsx("border-b border-line/60 last:border-0 hover:bg-surface/40", b.lifecycle === "expired" && "opacity-60")}>
                <td className="py-2 pl-4 pr-2">
                  <Link href={`/tv/panel/comercial/${b.id}`} className="flex items-center gap-3">
                    <Thumb b={b} className="h-12 w-20" />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold hover:text-sand">{b.advertiser_name}</span>
                      {b.title ? <span className="block max-w-[16rem] truncate text-xs text-fg-faint">{b.title}</span> : null}
                    </span>
                  </Link>
                </td>
                <td className="whitespace-nowrap px-2 py-2 text-fg-muted">
                  <span className="font-mono text-xs text-fg-faint">{b.slot}</span> {AD_SLOT_SPECS[b.slot].name}
                </td>
                <td className="px-2 py-2"><Status b={b} /></td>
                <td className="whitespace-nowrap px-2 py-2 text-fg-muted">
                  {range(b)}
                  {warn ? (
                    <span className="flex items-center gap-1 text-[0.7rem] text-amber-700 dark:text-amber-300">
                      <AlertTriangle size={11} aria-hidden />
                      {warn}
                    </span>
                  ) : null}
                </td>
                <td className="px-2 py-2 text-right tabular-nums">{fmtNum(b.views30)}</td>
                <td className="px-2 py-2 text-right tabular-nums">{fmtNum(b.clicks30)}</td>
                <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-fg-muted">
                  {b.views30 ? fmtPct(b.clicks30 / b.views30, 2) : "—"}
                </td>
                <td className="hidden px-2 py-2 xl:table-cell">
                  <Spark values={b.dailyViews} />
                </td>
                <td className="py-2 pl-2 pr-3"><Actions b={b} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Celular: filas de dos líneas */}
      <ul className="divide-y divide-line/60 md:hidden">
        {banners.map((b) => {
          const warn = warning(b);
          return (
            <li key={b.id} className={clsx("flex items-center gap-3 py-3 pl-3 pr-1", b.lifecycle === "expired" && "opacity-60")}>
              <Link href={`/tv/panel/comercial/${b.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                <Thumb b={b} className="h-12 w-20" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{b.advertiser_name}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-xs text-fg-muted">
                    <Status b={b} />
                    <span className="truncate">{b.slot} · {AD_SLOT_SPECS[b.slot].name} · {range(b)}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-xs tabular-nums text-fg-faint">
                    {warn ? <span className="text-amber-700 dark:text-amber-300">{warn} · </span> : null}
                    {fmtNum(b.views30)} impr. · {fmtNum(b.clicks30)} clics
                    {b.views30 ? ` · ${fmtPct(b.clicks30 / b.views30, 2)}` : ""}
                  </span>
                </span>
              </Link>
              <MobileMenu b={b} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
