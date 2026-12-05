import Link from "next/link";
import { ArrowLeft, Eye, MousePointerClick, Percent, Radio, Smartphone, Sparkles } from "lucide-react";

import { Heatmap, TrendChart } from "@/components/panel/ads/charts";
import { SellerReadingView } from "@/components/panel/ads/diagnosis-view";
import { InfoTip } from "@/components/panel/ads/info-tip";
import { ReportActions } from "@/components/panel/ads/report-actions";
import { ReportFilters, type ReportMode } from "@/components/panel/ads/report-filters";
import { PanelHeader } from "@/components/panel/panel-header";
import { TvLogo } from "@/components/tv/tv-logo";
import { clientIdeas, destinationLabel, sellerReading } from "@/lib/ads/diagnosis";
import { fmtCompact, fmtNum, fmtPct } from "@/lib/ads/format";
import { GLOSSARY, MEDIA_KIT_GLOSSARY, type GlossaryTerm } from "@/lib/ads/glossary";
import { listPanelAds } from "@/lib/ads/panel";
import { WEEKDAYS, countDaysPublished, getAdvertiserReport, getDashboard, parsePeriod } from "@/lib/ads/stats";
import { AD_SLOT_SPECS } from "@/lib/ads/types";
import { requireEditorialStaff } from "@/lib/editorial/auth";

export const dynamic = "force-dynamic";

/**
 * Reporte imprimible. Dos variantes:
 * - con `?anunciante=…`: lo que se le manda a un anunciante ("tu aviso se vio N veces");
 * - sin anunciante: el "kit de medios" del diario, para ofrecer espacios a
 *   anunciantes nuevos (audiencia, horarios, dispositivos, espacios).
 * Va siempre en "papel" (tema claro) para que el PDF salga como un documento.
 */

const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${iso}T12:00:00-03:00`));

function Kpi({ icon: Icon, label, value, sub, term }: { icon: typeof Eye; label: string; value: string; sub?: string; term?: GlossaryTerm }) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-fg-muted">
        <Icon size={14} aria-hidden />
        <span className="text-xs font-semibold">{label}</span>
        {term ? <InfoTip term={term} className="-ml-1" /> : null}
      </div>
      <p className="mt-2 font-display text-3xl font-semibold leading-none tracking-tight sm:text-4xl">{value}</p>
      {sub ? <p className="mt-1.5 text-xs text-fg-faint">{sub}</p> : null}
    </div>
  );
}

export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<{ anunciante?: string; periodo?: string; modo?: string; ideas?: string }>;
}) {
  const profile = await requireEditorialStaff();
  const params = await searchParams;
  const days = parsePeriod(params.periodo);
  const mode: ReportMode = params.modo === "resultados" ? "resultados" : "comprobante";
  const withIdeas = params.ideas === "1";
  const { banners, settings } = await listPanelAds();
  const dash = await getDashboard(days, banners, settings);
  const name = params.anunciante?.trim() || null;
  const report = name ? await getAdvertiserReport(days, banners, name, dash) : null;
  const reading = report ? sellerReading(report, dash) : null;
  const ideas = report && withIdeas ? clientIdeas(report, dash) : [];
  const advertisers = [...new Set(banners.map((b) => b.advertiser_name))].sort((a, b) => a.localeCompare(b, "es"));

  let peak = { d: 0, h: 0, v: -1 };
  dash.heatViews.forEach((row, d) => row.forEach((v, h) => { if (v > peak.v) peak = { d, h, v }; }));
  const mobileShare = dash.totals.views ? (dash.devices.find((d) => d.device === "mobile")?.views ?? 0) / dash.totals.views : 0;

  const daysPublished = report ? countDaysPublished(report.banners.map((b) => b.banner), dash.from, dash.to) : 0;
  const destLabel = report ? destinationLabel(report.banners.map((b) => b.banner.destination_url)) : "";
  const advMobile = report && report.totals.views ? report.devices[0].views / report.totals.views : 0;
  const slotNames = report ? [...new Set(report.banners.map((b) => AD_SLOT_SPECS[b.banner.slot].name))] : [];

  const summary = report
    ? [
        `*${report.name}* · Killa TV`,
        `Tu aviso estuvo publicado ${daysPublished} días (${fmtDate(report.from)} – ${fmtDate(report.to)}) en: ${slotNames.join(", ")}.`,
        ...(mode === "resultados"
          ? ["", `Se vio *${fmtNum(report.totals.views)}* veces.`, `${destLabel}: *${fmtNum(report.totals.clicks)}*.`]
          : []),
        ...(ideas.length ? ["", "Ideas para el próximo mes:", ...ideas.map((i) => `• ${i}`)] : []),
        "",
        "Gracias por anunciar en Killa TV.",
      ].join("\n")
    : `*Killa TV* · últimos ${days} días\n\nImpresiones: *${fmtNum(dash.totals.views)}*\nMobile: ${fmtPct(mobileShare, 0)}\nPico de audiencia: ${WEEKDAYS[peak.d]} ${peak.h} h`;

  const rangeFmt = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", timeZone: "America/Argentina/Salta" });

  return (
    <>
      <div className="no-print">
        <PanelHeader profile={profile} />
      </div>
      <main className="shell py-7 sm:py-10">
        <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Link href={`/tv/panel/comercial?periodo=${days}`} className="inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-sand">
              <ArrowLeft size={15} aria-hidden />
              Publicidad
            </Link>
            <h1 className="display mt-3 text-[clamp(1.8rem,5vw,2.8rem)]">Reporte</h1>
          </div>
          <ReportActions summary={summary} />
        </div>

        <ReportFilters advertisers={advertisers} state={{ advertiser: report ? report.name : null, days, mode, ideas: withIdeas }} />

        {reading ? <SellerReadingView reading={reading} /> : null}

        {/* ------------------------- el "papel" ------------------------- */}
        <article className="report-paper mx-auto mt-6 max-w-4xl overflow-hidden rounded-2xl p-6 shadow-2xl ring-1 ring-black/5 sm:p-10">
          <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
            <TvLogo className="h-9 w-auto" />
            <div className="text-right">
              <p className="font-mono text-[0.6rem] uppercase tracking-[0.16em] text-fg-faint">
                {report ? "Informe de campaña" : "Kit de medios"}
              </p>
              <p className="mt-1 text-sm text-fg-muted">
                {fmtDate(dash.from)} — {fmtDate(dash.to)}
              </p>
            </div>
          </header>

          {name && !report ? (
            <p className="py-10 text-center text-fg-muted">Sin campañas para «{name}».</p>
          ) : report ? (
            <>
              <section className="pt-8">
                <h2 className="display text-[clamp(1.9rem,5vw,3rem)]">{report.name}</h2>
                <p className="mt-3 max-w-2xl text-lg text-fg-muted">
                  Tu marca estuvo presente <b className="text-fg">{daysPublished} {daysPublished === 1 ? "día" : "días"}</b> en Killa TV, el diario
                  digital de los Valles Calchaquíes.
                </p>
              </section>

              {mode === "resultados" ? (
                <>
                  <section className="mt-7 grid gap-3 sm:grid-cols-3">
                    <Kpi icon={Eye} label="Veces que se vio tu aviso" value={fmtNum(report.totals.views)} />
                    <Kpi icon={MousePointerClick} label={destLabel} value={fmtNum(report.totals.clicks)} />
                    <Kpi icon={Smartphone} label="Desde el celular" value={fmtPct(advMobile, 0)} sub="de las personas que lo vieron" />
                  </section>
                  <section className="card mt-5 p-5">
                    <h3 className="font-display text-base font-semibold">Día por día</h3>
                    <div className="mt-4">
                      <TrendChart data={report.daily.slice(0, -1)} labels={{ views: "Vistas", clicks: "Clics" }} />
                    </div>
                  </section>
                </>
              ) : null}

              <section className="mt-6">
                <h3 className="font-display text-base font-semibold">Dónde salió</h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {report.banners.map(({ banner, views, clicks }) => (
                    <figure key={banner.id} className="card overflow-hidden">
                      <div className="grid aspect-[16/7] place-items-center bg-night/60 p-3">
                        {/* eslint-disable-next-line @next/next/no-img-element -- pieza ya optimizada */}
                        <img src={banner.imageUrl} alt={banner.alt} className="max-h-full max-w-full rounded object-contain ring-1 ring-line" />
                      </div>
                      <figcaption className="p-4">
                        <p className="text-sm font-semibold">{AD_SLOT_SPECS[banner.slot].name}</p>
                        <p className="text-xs text-fg-muted">
                          {AD_SLOT_SPECS[banner.slot].where} · {rangeFmt.format(new Date(banner.starts_at))} – {rangeFmt.format(new Date(banner.ends_at))}
                        </p>
                        {mode === "resultados" ? (
                          <p className="mt-1.5 text-xs text-fg-faint">
                            {fmtNum(views)} vistas · {fmtNum(clicks)} clics
                          </p>
                        ) : null}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </section>

              {ideas.length > 0 ? (
                <section className="mt-6 rounded-2xl bg-cyan/[0.06] p-5 ring-1 ring-cyan/20">
                  <h3 className="font-display text-base font-semibold">Ideas para el próximo mes</h3>
                  <ul className="mt-3 space-y-2">
                    {ideas.map((i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm">
                        <Sparkles size={14} className="mt-[3px] shrink-0 text-cyan" aria-hidden />
                        {i}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {mode === "resultados" ? (
                <dl className="mt-6 grid gap-x-8 gap-y-2 border-t border-line pt-4 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="font-semibold">Veces que se vio</dt>
                    <dd className="mt-0.5 text-fg-muted">Cada vez que el aviso estuvo al menos a la mitad en la pantalla de un lector durante un segundo. No cuentan robots.</dd>
                  </div>
                  <div>
                    <dt className="font-semibold">{destLabel}</dt>
                    <dd className="mt-0.5 text-fg-muted">Cada vez que alguien tocó tu aviso y fue al enlace de tu campaña.</dd>
                  </div>
                </dl>
              ) : null}
            </>
          ) : (
            <>
              <section className="pt-8">
                <h2 className="display text-[clamp(1.9rem,5vw,3rem)]">Killa TV</h2>
                <p className="mt-2 text-base text-fg-muted">Noticias de los Valles Calchaquíes · killa.com.ar/tv</p>
              </section>
              <section className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Kpi term="impresiones" icon={Eye} label="Impresiones" value={fmtCompact(dash.totals.views)} sub={`últimos ${days} días`} />
                <Kpi term="clics" icon={MousePointerClick} label="Clics" value={fmtNum(dash.totals.clicks)} sub={`CTR ${fmtPct(dash.totals.ctr, 2)}`} />
                <Kpi term="dispositivo" icon={Percent} label="Mobile" value={fmtPct(mobileShare, 0)} />
                <Kpi icon={Radio} label="Pico de audiencia" value={`${peak.h} h`} sub={WEEKDAYS[peak.d]} />
              </section>
              <section className="card mt-5 p-5">
                <h3 className="flex items-center gap-1.5 font-display text-base font-semibold">Impresiones por día y hora <InfoTip term="porDiaHora" /></h3>
                <div className="mt-4">
                  <Heatmap views={dash.heatViews} clicks={dash.heatClicks} />
                </div>
              </section>
              <section className="card mt-5 p-5">
                <h3 className="font-display text-base font-semibold">Formatos</h3>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {dash.slots.map((s) => (
                    <div key={s.slot} className="rounded-xl border border-line p-3">
                      <p className="text-sm font-semibold">{s.name}</p>
                      <p className="mt-0.5 text-xs text-fg-muted">{AD_SLOT_SPECS[s.slot].where}</p>
                      <p className="mt-2 text-xs text-fg-faint">
                        {AD_SLOT_SPECS[s.slot].desktop.width}×{AD_SLOT_SPECS[s.slot].desktop.height}
                        {s.views > 0 ? ` · ${fmtNum(s.views)} impr. · CTR ${fmtPct(s.ctr, 2)}` : ""}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
              <section className="mt-8 rounded-2xl bg-night/60 p-5 ring-1 ring-line" aria-label="Glosario">
                <h3 className="font-mono text-[0.6rem] uppercase tracking-[0.16em] text-fg-faint">Glosario</h3>
                <dl className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                  {MEDIA_KIT_GLOSSARY.map((t) => (
                    <div key={t}>
                      <dt className="text-xs font-semibold text-fg">{GLOSSARY[t].label}</dt>
                      <dd className="mt-0.5 text-xs leading-relaxed text-fg-muted">{GLOSSARY[t].text}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            </>
          )}

          <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-5 text-xs text-fg-faint">
            <span>{report ? "Gracias por anunciar en Killa TV." : "Killa TV · El Canal Oficial del Valle Calchaquí"}</span>
            <span>killa.com.ar/tv</span>
          </footer>
        </article>
      </main>
    </>
  );
}
