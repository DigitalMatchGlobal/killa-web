import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Eye, FileText, Lightbulb, Megaphone, MousePointerClick, Percent } from "lucide-react";
import { clsx } from "clsx";

import { lightFor } from "@/lib/ads/diagnosis";
import type { GlossaryTerm } from "@/lib/ads/glossary";
import type { PanelAdBanner } from "@/lib/ads/panel";
import { PERIODS, type Dashboard } from "@/lib/ads/stats";
import { AD_SLOT_IDS, AD_SLOT_SPECS } from "@/lib/ads/types";

import { fmtCompact, fmtNum, fmtPct } from "@/lib/ads/format";

import { Heatmap, RankBars, Spark, SplitBar, TrendChart } from "./charts";
import { LIGHT_LABEL } from "./diagnosis-view";
import { InfoTip } from "./info-tip";

function Delta({ now, before, inverse = false }: { now: number; before: number | null | undefined; inverse?: boolean }) {
  if (before === null || before === undefined || before === 0) {
    return <span className="text-xs text-fg-faint">—</span>;
  }
  const change = now / before - 1;
  const good = inverse ? change < 0 : change >= 0;
  const Icon = change >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={clsx("inline-flex items-center gap-0.5 text-xs font-semibold", good ? "text-emerald-600 dark:text-emerald-300" : "text-red-600 dark:text-red-300")}>
      <Icon size={14} aria-hidden />
      {change >= 0 ? "+" : ""}
      {Math.round(change * 100)} %
      <span className="ml-1 hidden font-normal text-fg-faint sm:inline">vs. período anterior</span>
    </span>
  );
}

function Tile({
  icon: Icon,
  label,
  value,
  delta,
  spark,
  sparkColor,
  hero,
  term,
}: {
  term?: GlossaryTerm;
  icon: typeof Eye;
  label: string;
  value: string;
  delta: React.ReactNode;
  spark?: number[];
  sparkColor?: string;
  hero?: boolean;
}) {
  return (
    <article className={clsx("card relative overflow-hidden p-4 sm:p-5", hero && "col-span-2 lg:col-span-1")}>
      <div className="flex items-center gap-2 text-fg-muted">
        <Icon size={15} aria-hidden />
        <p className="text-xs font-semibold">{label}</p>
        {term ? <InfoTip term={term} className="-ml-1" /> : null}
      </div>
      <p className={clsx("mt-3 font-display font-semibold leading-none tracking-tight", hero ? "text-[2.6rem] sm:text-5xl" : "text-2xl sm:text-4xl")}>{value}</p>
      <div className="mt-2">{delta}</div>
      {spark ? (
        <div className="mt-3 -mb-1">
          <Spark values={spark} color={sparkColor} />
        </div>
      ) : null}
    </article>
  );
}

const TONE = {
  cyan: "border-cyan/30 bg-cyan/[0.06]",
  amber: "border-amber-400/30 bg-amber-400/[0.06]",
  neutral: "border-line bg-surface/40",
};

export function DashboardView({ dash, banners, freeSlots }: { dash: Dashboard; banners: PanelAdBanner[]; freeSlots: number }) {
  const active = banners.filter((b) => b.lifecycle === "active").length;
  const prev = dash.previous;
  const mobile = dash.devices.find((d) => d.device === "mobile")!;
  const desktop = dash.devices.find((d) => d.device === "desktop")!;
  const home = dash.pages.find((p) => p.page === "home")!;
  const article = dash.pages.find((p) => p.page === "article")!;
  const hasData = dash.totals.views > 0;

  return (
    <div className="mt-6 space-y-5">
      {/* Filtros: una fila, arriba de todo, rige todo lo de abajo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-full border border-line p-1" role="group" aria-label="Período">
          {PERIODS.map((p) => (
            <Link
              key={p}
              href={`/tv/panel/comercial?periodo=${p}`}
              aria-current={dash.days === p ? "true" : undefined}
              className={clsx(
                "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                dash.days === p ? "bg-sand/15 text-sand" : "text-fg-muted hover:text-fg",
              )}
            >
              {p} días
            </Link>
          ))}
        </div>
        <Link href={`/tv/panel/comercial/reporte?periodo=${dash.days}`} className="btn btn-ghost min-h-10 px-4 text-sm">
          <FileText size={15} aria-hidden />
          Reportes
        </Link>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile
          hero
          term="impresiones"
          icon={Eye}
          label="Impresiones"
          value={fmtCompact(dash.totals.views)}
          delta={<Delta now={dash.totals.views} before={prev?.views} />}
          spark={dash.daily.slice(0, -1).map((d) => d.views)}
        />
        <Tile
          term="clics"
          icon={MousePointerClick}
          label="Clics"
          value={fmtNum(dash.totals.clicks)}
          delta={<Delta now={dash.totals.clicks} before={prev?.clicks} />}
          spark={dash.daily.slice(0, -1).map((d) => d.clicks)}
          sparkColor="var(--viz-clicks)"
        />
        <Tile term="ctr" icon={Percent} label="CTR" value={fmtPct(dash.totals.ctr, 2)} delta={<Delta now={dash.totals.ctr} before={prev?.ctr} />} />
        <Tile
          term="campanasActivas"
          icon={Megaphone}
          label="Campañas activas"
          value={String(active)}
          delta={<span className="text-xs text-fg-faint">{freeSlots}/{AD_SLOT_IDS.length} espacios con disponibilidad</span>}
        />
      </section>

      {dash.insights.length > 0 ? (
        <section aria-label="Destacados">
          <h2 className="flex items-center gap-2 font-mono text-[0.62rem] uppercase tracking-[0.16em] text-fg-faint">
            <Lightbulb size={13} aria-hidden /> Destacados <InfoTip term="destacados" />
          </h2>
          <div className="-mx-5 mt-3 flex snap-x gap-3 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 xl:grid-cols-5">
            {dash.insights.map((ins) => (
              <article key={ins.title} className={clsx("min-w-[16rem] snap-start rounded-2xl border p-4 sm:min-w-0", TONE[ins.tone])}>
                <p className="font-display text-base font-semibold leading-snug">{ins.title}</p>
                <p className="mt-2 text-xs leading-relaxed text-fg-muted">{ins.body}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <section className="card p-4 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="flex items-center gap-1.5 font-display text-lg font-semibold">Impresiones y clics <InfoTip term="evolucion" /></h2>
          <p className="text-xs text-fg-faint">Por día · hasta ayer</p>
        </div>
        <div className="mt-5">{hasData ? <TrendChart data={dash.daily.slice(0, -1)} /> : <Empty />}</div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="card p-4 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="flex items-center gap-1.5 font-display text-lg font-semibold">Impresiones por día y hora <InfoTip term="porDiaHora" /></h2>
            <p className="text-xs text-fg-faint">GMT−3</p>
          </div>
          <div className="mt-5">{hasData ? <Heatmap views={dash.heatViews} clicks={dash.heatClicks} /> : <Empty />}</div>
        </section>

        <section className="card space-y-7 p-4 sm:p-6">
          <div>
            <h2 className="flex items-center gap-1.5 font-display text-lg font-semibold">Dispositivo <InfoTip term="dispositivo" /></h2>
            <div className="mt-4">
              <SplitBar
                parts={[
                  { label: "Mobile", value: mobile.views, detail: `CTR ${fmtPct(mobile.ctr, 2)}` },
                  { label: "Desktop", value: desktop.views, detail: `CTR ${fmtPct(desktop.ctr, 2)}` },
                ]}
              />
            </div>
          </div>
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">Ubicación <InfoTip term="ubicacion" /></h3>
            <div className="mt-3">
              <SplitBar
                parts={[
                  { label: "Portada", value: home.views, detail: `CTR ${fmtPct(home.views ? home.clicks / home.views : 0, 2)}` },
                  { label: "Notas", value: article.views, detail: `CTR ${fmtPct(article.views ? article.clicks / article.views : 0, 2)}` },
                ]}
              />
            </div>
          </div>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <section className="card p-4 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="flex items-center gap-1.5 font-display text-lg font-semibold">Rendimiento por espacio <InfoTip term="rendimientoEspacio" /></h2>
            <p className="text-xs text-fg-faint">CTR</p>
          </div>
          <div className="mt-5">
            <RankBars
              rows={[...dash.slots]
                .sort((a, b) => b.ctr - a.ctr)
                .map((s) => ({
                  key: s.slot,
                  label: `${s.slot} · ${s.name}`,
                  value: s.ctr,
                  valueLabel: fmtPct(s.ctr, 2),
                  sub: `${fmtNum(s.views)} impr. · ${fmtNum(s.clicks)} clics · ${AD_SLOT_SPECS[s.slot].desktop.width}×${AD_SLOT_SPECS[s.slot].desktop.height}`,
                  dim: s.views === 0,
                }))}
            />
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="p-4 sm:p-6">
            <h2 className="font-display text-lg font-semibold">Anunciantes</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-sm">
              <thead>
                <tr className="border-y border-line text-left font-mono text-[0.58rem] uppercase tracking-[0.12em] text-fg-faint">
                  <th className="px-4 py-2.5 font-normal sm:px-6"><span className="inline-flex items-center gap-0.5">Anunciante <InfoTip term="semaforo" /></span></th>
                  <th className="px-3 py-2.5 text-right font-normal"><span className="inline-flex items-center gap-0.5">Impr. <InfoTip term="impresiones" /></span></th>
                  <th className="px-3 py-2.5 text-right font-normal">Clics</th>
                  <th className="px-3 py-2.5 text-right font-normal"><span className="inline-flex items-center gap-0.5">CTR <InfoTip term="ctr" /></span></th>
                  <th className="px-3 py-2.5 font-normal"><span className="inline-flex items-center gap-0.5">SOV <InfoTip term="sov" /></span></th>
                  <th className="w-28 px-4 py-2.5 font-normal sm:px-6">Tendencia</th>
                </tr>
              </thead>
              <tbody>
                {dash.advertisers.map((a) => (
                  <tr key={a.name} className="border-b border-line/60 last:border-0 hover:bg-surface/40">
                    <td className="px-4 py-3 sm:px-6">
                      {(() => {
                        const light = lightFor(a.ctr, dash.totals.ctr, a.views);
                        return (
                          <Link href={`/tv/panel/comercial/reporte?anunciante=${encodeURIComponent(a.name)}&periodo=${dash.days}`} className="inline-flex items-center gap-2 font-semibold hover:text-sand">
                            <span
                              className={clsx("size-2.5 shrink-0 rounded-full", light === "green" ? "bg-[#22a35a]" : light === "yellow" ? "bg-[#f5b301]" : light === "red" ? "bg-[#e5484d]" : "bg-line-strong")}
                              title={light ? LIGHT_LABEL[light] : "Pocos datos"}
                            />
                            <span className="sr-only">{light ? LIGHT_LABEL[light] : "Pocos datos"}: </span>
                            {a.name}
                          </Link>
                        );
                      })()}
                      <p className="font-mono text-[0.58rem] uppercase tracking-[0.1em] text-fg-faint">
                        {a.slots.map((s) => `${s} · ${AD_SLOT_SPECS[s].name}`).join(" / ")}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                      {a.views === 0 ? <span className="text-xs text-fg-faint">programado</span> : fmtNum(a.views)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{fmtNum(a.clicks)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{fmtPct(a.ctr, 2)}</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-16 rounded-full bg-line/60">
                          <div className="h-full rounded-full" style={{ width: `${Math.round(a.share * 100)}%`, background: "var(--viz-views)" }} />
                        </div>
                        <span className="whitespace-nowrap text-xs tabular-nums text-fg-muted">{Math.round(a.share * 100)} %</span>
                      </div>
                    </td>
                    <td className="px-4 py-2 sm:px-6">
                      <Spark values={a.daily} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <p className="text-xs leading-relaxed text-fg-faint">
        Impresión visible: ≥ 50 % del aviso en pantalla durante 1 s (estándar IAB/MRC). Excluye tráfico de bots y previsualizaciones.
      </p>
    </div>
  );
}

function Empty() {
  return <p className="py-10 text-center text-sm text-fg-faint">Sin datos en el período.</p>;
}
