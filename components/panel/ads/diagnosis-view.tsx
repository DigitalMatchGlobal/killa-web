import { EyeOff } from "lucide-react";
import { clsx } from "clsx";

import type { Light, SellerReading } from "@/lib/ads/diagnosis";

/**
 * Lectura INTERNA de la campaña, para Nico. Va arriba del informe, con
 * `no-print`: no sale en el PDF ni se manda al anunciante.
 * El color nunca va solo: la luz encendida tiene su rótulo y su oración.
 */
const LIGHTS: Light[] = ["red", "yellow", "green"];
export const LIGHT_ON: Record<Light, string> = {
  red: "bg-[#e5484d] shadow-[0_0_14px_#e5484d99]",
  yellow: "bg-[#f5b301] shadow-[0_0_14px_#f5b30199]",
  green: "bg-[#22a35a] shadow-[0_0_14px_#22a35a99]",
};
const BAR: Record<Light, string> = { red: "bg-[#e5484d]", yellow: "bg-[#f5b301]", green: "bg-[#22a35a]" };
export const LIGHT_LABEL: Record<Light, string> = { red: "Por debajo", yellow: "En el promedio", green: "Muy bien" };
const DOT = { good: "bg-[#22a35a]", sell: "bg-cyan", fix: "bg-[#f5b301]" } as const;
const KIND = { good: "Bien", sell: "Oportunidad de venta", fix: "Para corregir" } as const;

const num = (n: number) => (n >= 10 ? String(Math.round(n)) : n.toFixed(1).replace(".", ",").replace(",0", ""));

export function SellerReadingView({ reading }: { reading: SellerReading }) {
  const { light, headline, mine, site, tips } = reading;
  const max = Math.max(mine, site, 0.0001) * 1.1;

  return (
    <section className="no-print card mx-auto mt-6 max-w-4xl p-5 sm:p-6" aria-label="Lectura interna">
      <p className="flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.16em] text-fg-faint">
        <EyeOff size={12} aria-hidden /> Lectura interna · no sale en el informe
      </p>

      <div className="mt-4 grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-7">
        <div className="flex items-center gap-3 sm:flex-col sm:gap-2">
          <div className="flex gap-2 rounded-full bg-[#0b1424] p-2 ring-1 ring-line sm:flex-col" aria-hidden>
            {LIGHTS.map((l) => (
              <span key={l} className={clsx("size-6 rounded-full", light === l ? LIGHT_ON[l] : "bg-white/10")} />
            ))}
          </div>
          {light ? <span className="text-xs font-semibold text-fg-muted">{LIGHT_LABEL[light]}</span> : null}
        </div>

        <div className="min-w-0">
          <p className="font-display text-xl font-semibold leading-tight">{headline}</p>

          <div className="mt-4 space-y-2.5">
            <p className="text-xs text-fg-faint">Clics cada 1.000 vistas</p>
            {[
              { label: "Esta campaña", value: mine, cls: light ? BAR[light] : "bg-fg-faint" },
              { label: "Promedio del sitio", value: site, cls: "bg-fg-faint/60" },
            ].map((row) => (
              <div key={row.label} className="grid grid-cols-[minmax(0,1fr)_2.5rem] items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[8.5rem_minmax(0,1fr)_2.5rem]">
                <span className={clsx("col-span-2 truncate sm:col-span-1", row.label === "Esta campaña" ? "font-semibold" : "text-fg-muted")}>{row.label}</span>
                <span className="h-2.5 rounded-full bg-line/50">
                  <span className={clsx("block h-full rounded-full", row.cls)} style={{ width: `${Math.max(3, (row.value / max) * 100)}%` }} />
                </span>
                <span className="text-right font-display font-semibold tabular-nums">{num(row.value)}</span>
              </div>
            ))}
          </div>

          {tips.length > 0 ? (
            <ul className="mt-4 space-y-2 border-t border-line pt-4">
              {tips.map((t) => (
                <li key={t.text} className="flex items-start gap-2.5 text-sm">
                  <span className={clsx("mt-1.5 size-2 shrink-0 rounded-full", DOT[t.kind])} aria-hidden />
                  <span>
                    <span className="sr-only">{KIND[t.kind]}: </span>
                    {t.text}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {tips.length > 0 ? (
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.7rem] text-fg-faint" aria-hidden>
              <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-[#f5b301]" />Para corregir</span>
              <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-cyan" />Oportunidad de venta</span>
              <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-[#22a35a]" />Bien</span>
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
