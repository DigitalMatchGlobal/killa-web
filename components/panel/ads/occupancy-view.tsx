import Link from "next/link";
import { clsx } from "clsx";

import type { OccupancyRow } from "@/lib/ads/stats";

import { InfoTip } from "./info-tip";

/**
 * Calendario de ocupación: qué espacio está vendido y cuál está libre, de
 * 7 días atrás a 60 adelante. Cada fila es un espacio; cada barra, un aviso.
 * La franja de abajo de cada fila es la carga del día (libre / con lugar /
 * completo), que es lo que hay que mirar para vender.
 */
export function OccupancyView({ rows, days, back }: { rows: OccupancyRow[]; days: string[]; back: number }) {
  const total = days.length;
  const pctX = (i: number) => `${(i / total) * 100}%`;
  const months = days
    .map((d, i) => ({ d, i }))
    .filter(({ d, i }) => d.endsWith("-01") || (i === 0 && !days.slice(1, 10).some((x) => x.endsWith("-01"))));
  const fmtMonth = (iso: string) =>
    new Intl.DateTimeFormat("es-AR", { month: "long" }).format(new Date(`${iso}T12:00:00-03:00`));
  const fmtDay = (iso: string) =>
    new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short" }).format(new Date(`${iso}T12:00:00-03:00`));

  return (
    <section className="mt-6 space-y-5">
      <div className="card p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-1.5 font-display text-lg font-semibold">Inventario <InfoTip term="inventario" /></h2>
            <p className="mt-1 text-xs text-fg-faint">Próximos 60 días</p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs text-fg-muted" aria-hidden>
            <span className="flex items-center gap-1.5"><span className="h-2 w-4 rounded-sm bg-emerald-500/70" />Libre</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-4 rounded-sm bg-amber-500/70" />Parcial</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-4 rounded-sm bg-red-500/70" />Completo</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-px bg-sand" />Hoy</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-4 rounded-sm bg-cyan-deep/80 ring-1 ring-cyan/60 ring-inset" />Programada</span>
          </div>
        </div>

        <div className="-mx-4 mt-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div className="min-w-[44rem]">
            {/* meses */}
            <div className="relative ml-36 h-5 border-b border-line">
              {months.map(({ d, i }) => (
                <span key={d} className="absolute top-0 font-mono text-[0.6rem] uppercase tracking-[0.12em] text-fg-faint" style={{ left: pctX(i) }}>
                  {fmtMonth(d)}
                </span>
              ))}
            </div>

            {rows.map((row) => (
              <div key={row.slot} className="flex border-b border-line/60 py-3 last:border-0">
                <div className="w-36 shrink-0 pr-3">
                  <p className="text-sm font-semibold">
                    {row.slot} · {row.name}
                  </p>
                  <p className="text-xs text-fg-faint">
                    {row.mode === "exclusive" ? "Exclusivo" : `Rotativo · máx. ${row.max}`}
                  </p>
                  <p className={clsx("mt-1 text-xs font-semibold", row.freeDays > 0 ? "text-emerald-600 dark:text-emerald-300" : "text-fg-faint")}>
                    {row.freeDays > 0 ? `${row.freeDays} d disponibles` : "Completo"}
                  </p>
                </div>

                <div className="relative min-w-0 flex-1">
                  {/* hoy */}
                  <div className="absolute inset-y-0 z-10 w-px bg-sand" style={{ left: pctX(back) }} aria-hidden />
                  {/* avisos */}
                  <div className="relative space-y-1" style={{ minHeight: Math.max(1, row.bars.length) * 26 }}>
                    {row.bars.map((bar, i) => (
                      <Link
                        key={bar.id}
                        href={`/tv/panel/comercial/${bar.id}`}
                        title={`${bar.advertiser}: ${fmtDay(days[bar.start])} → ${fmtDay(days[Math.min(total - 1, bar.end - 1)])}`}
                        className={clsx(
                          "absolute flex h-[22px] items-center overflow-hidden rounded-md px-2 text-[11px] font-semibold text-white transition-[filter] hover:brightness-110",
                          bar.lifecycle === "scheduled" ? "bg-cyan-deep/80 ring-1 ring-cyan/60 ring-inset" : "bg-cyan-deep",
                        )}
                        style={{ left: pctX(bar.start), width: `calc(${pctX(bar.end - bar.start)} - 2px)`, top: i * 26 }}
                      >
                        <span className="truncate">{bar.advertiser}</span>
                      </Link>
                    ))}
                  </div>
                  {/* carga del día */}
                  <div className="mt-2 flex h-1.5 gap-px">
                    {row.load.map((n, i) => (
                      <span
                        key={i}
                        className={clsx(
                          "flex-1 rounded-[1px]",
                          i < back ? "opacity-30" : "",
                          n === 0 ? "bg-emerald-500/70" : n < row.max ? "bg-amber-500/70" : "bg-red-500/70",
                        )}
                        title={`${fmtDay(days[i])}: ${n} de ${row.max}`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </section>
  );
}
