import Link from "next/link";
import { ChevronDown } from "lucide-react";

import type { PanelAdBanner } from "@/lib/ads/panel";
import type { AdSlotId } from "@/lib/ads/types";

import { Thumb } from "./campaigns-list";

/**
 * Quién está en el aire en cada espacio, plegado por defecto para que la
 * tarjeta no pese: el renglón cerrado dice cuántas hay y asoma las miniaturas;
 * al abrirlo, cada campaña con su anunciante y hasta cuándo (enlace a la
 * campaña). Lo programado y lo pausado va resumido en una línea a Campañas.
 */

const dateFmt = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", timeZone: "America/Argentina/Salta" });

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function SlotOccupants({ slot, banners, max }: { slot: AdSlotId; banners: PanelAdBanner[]; max: number }) {
  const live = banners.filter((b) => b.lifecycle === "active").sort((a, b) => Date.parse(a.ends_at) - Date.parse(b.ends_at));
  const scheduled = banners.filter((b) => b.lifecycle === "scheduled").length;
  const paused = banners.filter((b) => b.lifecycle === "paused").length;
  const rest = [scheduled ? plural(scheduled, "programada", "programadas") : null, paused ? plural(paused, "pausada", "pausadas") : null]
    .filter(Boolean)
    .join(" · ");
  const label = <span className="font-mono text-[0.6rem] uppercase tracking-[0.12em] text-fg-faint">En el aire · {live.length} de {max}</span>;

  if (live.length === 0 && !rest) {
    return (
      <div className="mt-4 border-t border-line pt-3">
        {/* Misma caja que el <summary> de abajo: las tarjetas cerradas miden todas igual. */}
        <div className="flex min-h-9 items-center justify-between">
          {label}
          <span className="text-xs text-fg-faint">Libre</span>
        </div>
      </div>
    );
  }

  return (
    <details className="group/occ mt-4 border-t border-line pt-3">
      <summary className="-mx-2 flex min-h-9 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-2 hover:bg-surface [&::-webkit-details-marker]:hidden">
        {label}
        <span className="flex items-center gap-2">
          {live.length > 0 ? (
            <span className="flex -space-x-2 group-open/occ:hidden">
              {live.slice(0, 3).map((b) => (
                <Thumb key={b.id} b={b} className="h-5 w-8 ring-2 ring-surface" />
              ))}
            </span>
          ) : (
            <span className="text-xs text-fg-faint group-open/occ:hidden">Libre</span>
          )}
          <ChevronDown size={15} aria-hidden className="text-fg-faint transition-transform group-open/occ:rotate-180" />
        </span>
      </summary>
      {live.length > 0 ? (
        <ul className="mt-1 space-y-0.5">
          {live.map((b) => (
            <li key={b.id}>
              <Link
                href={`/tv/panel/comercial/${b.id}`}
                className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface"
              >
                <Thumb b={b} className="h-7 w-11" />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{b.advertiser_name}</span>
                <span className="shrink-0 font-mono text-[0.6rem] uppercase tracking-[0.1em] text-fg-faint">
                  hasta {dateFmt.format(new Date(b.ends_at))}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {rest ? (
        <Link href={`/tv/panel/comercial?vista=avisos&espacio=${slot}`} className="mt-1 inline-block text-xs text-fg-faint hover:text-sand">
          + {rest}
        </Link>
      ) : null}
    </details>
  );
}
