"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { clsx } from "clsx";

const BASE = "/tv/panel/comercial/reporte";

export type ReportMode = "comprobante" | "resultados";
type State = { advertiser: string | null; days: number; mode: ReportMode; ideas: boolean };

export function reportHref(s: State) {
  const q = new URLSearchParams({ periodo: String(s.days) });
  if (s.advertiser) {
    q.set("anunciante", s.advertiser);
    if (s.mode !== "comprobante") q.set("modo", s.mode);
    if (s.ideas) q.set("ideas", "1");
  }
  return `${BASE}?${q}`;
}

const pill = (on: boolean) =>
  clsx("rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors", on ? "bg-sand/15 text-sand" : "text-fg-muted hover:text-fg");

/**
 * Controles del reporte, en una fila y a la misma altura. Con un anunciante
 * elegido aparecen las opciones del informe: qué se le muestra (sólo el
 * comprobante de publicación o también resultados) y si lleva ideas.
 */
export function ReportFilters({ advertisers, state }: { advertisers: string[]; state: State }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div className="no-print mt-6 flex flex-wrap items-center gap-3">
      <label className="relative w-full sm:w-72">
        <span className="sr-only">Reporte para</span>
        <select
          value={state.advertiser ?? ""}
          onChange={(e) => startTransition(() => router.push(reportHref({ ...state, advertiser: e.target.value || null })))}
          className="h-10 w-full appearance-none rounded-full border border-line bg-midnight pl-4 pr-10 text-sm font-semibold text-fg outline-none focus:border-sand"
        >
          <option value="">Kit de medios</option>
          <optgroup label="Anunciantes">
            {advertisers.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </optgroup>
        </select>
        {pending ? (
          <Loader2 size={15} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-fg-faint" aria-hidden />
        ) : (
          <ChevronDown size={15} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-fg-faint" aria-hidden />
        )}
      </label>

      <div className="flex h-10 items-center rounded-full border border-line p-1" role="group" aria-label="Período">
        {[7, 30, 90].map((p) => (
          <Link key={p} href={reportHref({ ...state, days: p })} aria-current={state.days === p ? "true" : undefined} className={pill(state.days === p)}>
            {p} días
          </Link>
        ))}
      </div>

      {state.advertiser ? (
        <>
          <div className="flex h-10 items-center rounded-full border border-line p-1" role="group" aria-label="Contenido del informe">
            <Link href={reportHref({ ...state, mode: "comprobante" })} aria-current={state.mode === "comprobante" ? "true" : undefined} className={pill(state.mode === "comprobante")}>
              Comprobante
            </Link>
            <Link href={reportHref({ ...state, mode: "resultados" })} aria-current={state.mode === "resultados" ? "true" : undefined} className={pill(state.mode === "resultados")}>
              Con resultados
            </Link>
          </div>
          <Link
            href={reportHref({ ...state, ideas: !state.ideas })}
            aria-pressed={state.ideas}
            className={clsx(
              "inline-flex h-10 items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-colors",
              state.ideas ? "border-sand/50 bg-sand/10 text-sand" : "border-line text-fg-muted hover:text-fg",
            )}
          >
            <span className={clsx("grid size-4 place-items-center rounded border", state.ideas ? "border-sand bg-sand text-midnight" : "border-line-strong")}>
              {state.ideas ? <Check size={11} strokeWidth={3} aria-hidden /> : null}
            </span>
            Ideas para el próximo mes
          </Link>
        </>
      ) : null}
    </div>
  );
}
