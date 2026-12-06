import Link from "next/link";
import type { PanelAdBanner } from "@/lib/ads/panel";
import type { AdSlotId } from "@/lib/ads/types";

import { Thumb } from "./campaigns-list";

/**
 * Quién está en el aire en cada espacio, dentro de su tarjeta: miniatura +
 * anunciante + hasta cuándo; cada fila abre la campaña. Lo programado y lo
 * pausado no se lista: va resumido en una línea que lleva a Campañas.
 */

const dateFmt = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", timeZone: "America/Argentina/Salta" });

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function SlotOccupants({ slot, banners }: { slot: AdSlotId; banners: PanelAdBanner[] }) {
  const live = banners.filter((b) => b.lifecycle === "active").sort((a, b) => Date.parse(a.ends_at) - Date.parse(b.ends_at));
  const scheduled = banners.filter((b) => b.lifecycle === "scheduled").length;
  const paused = banners.filter((b) => b.lifecycle === "paused").length;
  const rest = [scheduled ? plural(scheduled, "programada", "programadas") : null, paused ? plural(paused, "pausada", "pausadas") : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      {live.length > 0 ? (
        <ul className="mt-2 space-y-0.5">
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
      ) : (
        <p className="mt-2 py-1.5 text-sm text-fg-faint">Libre</p>
      )}
      {rest ? (
        <Link href={`/tv/panel/comercial?vista=avisos&espacio=${slot}`} className="mt-1 inline-block text-xs text-fg-faint hover:text-sand">
          + {rest}
        </Link>
      ) : null}
    </>
  );
}
