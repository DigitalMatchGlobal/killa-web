import Link from "next/link";
import type { Metadata } from "next";
import { ArrowDownRight, ArrowLeft, ArrowUpRight, Clock, Eye, FlaskConical, Megaphone, Radio, Smartphone, Users } from "lucide-react";
import { clsx } from "clsx";

import { ReadersTrend, ShareBars } from "@/components/panel/audience/charts";
import { InfoTip } from "@/components/panel/ads/info-tip";
import { SplitBar } from "@/components/panel/ads/charts";
import { PanelHeader } from "@/components/panel/panel-header";
import type { GlossaryTerm } from "@/lib/ads/glossary";
import { fmtCompact, fmtNum } from "@/lib/ads/format";
import { getAudience } from "@/lib/audience";
import { AUDIENCE_PERIODS, CHANNEL_LABEL, parseAudiencePeriod, type AudienceReport } from "@/lib/audience/types";
import { requireEditorialStaff } from "@/lib/editorial/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Audiencia" };

const fmtDuration = (seconds: number) => {
  const s = Math.round(seconds);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`;
};

function Delta({ now, before }: { now: number; before: number | undefined }) {
  if (!before) return <span className="text-xs text-fg-faint">—</span>;
  const change = now / before - 1;
  const Icon = change >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={clsx("inline-flex items-center gap-0.5 text-xs font-semibold", change >= 0 ? "text-emerald-600 dark:text-emerald-300" : "text-red-600 dark:text-red-300")}>
      <Icon size={14} aria-hidden />
      {change >= 0 ? "+" : ""}
      {Math.round(change * 100)} %<span className="ml-1 hidden font-normal text-fg-faint sm:inline">vs. período anterior</span>
    </span>
  );
}

function Tile({ icon: Icon, label, term, value, delta, hero }: { icon: typeof Eye; label: string; term: GlossaryTerm; value: string; delta: React.ReactNode; hero?: boolean }) {
  return (
    <article className={clsx("card p-4 sm:p-5", hero && "col-span-2 lg:col-span-1")}>
      <div className="flex items-center gap-2 text-fg-muted">
        <Icon size={15} aria-hidden />
        <p className="text-xs font-semibold">{label}</p>
        <InfoTip term={term} className="-ml-1" />
      </div>
      <p className={clsx("mt-3 font-display font-semibold leading-none tracking-tight", hero ? "text-[2.6rem] sm:text-5xl" : "text-2xl sm:text-4xl")}>{value}</p>
      <div className="mt-2">{delta}</div>
    </article>
  );
}

export default async function AudiencePage({ searchParams }: { searchParams: Promise<{ periodo?: string }> }) {
  const profile = await requireEditorialStaff();
  const days = parseAudiencePeriod((await searchParams).periodo);
  const result = await getAudience(days);

  return (
    <>
      <PanelHeader profile={profile} />

      <main className="shell py-7 sm:py-10">
        <Link href="/tv/panel" className="inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-sand">
          <ArrowLeft size={15} aria-hidden />
          Noticias
        </Link>

        <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <h1 className="display text-[clamp(2rem,7vw,3.4rem)]">Audiencia</h1>
          {result.status === "ok" && result.report.realtime !== null ? (
            <p className="inline-flex items-center gap-2 self-start rounded-full border border-emerald-400/40 bg-emerald-400/10 px-3.5 py-1.5 text-sm sm:self-auto">
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:animate-none" />
                <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
              </span>
              <span className="font-semibold tabular-nums">{fmtNum(result.report.realtime)}</span>
              <span className="text-fg-muted">en el sitio ahora</span>
              <InfoTip term="ahora" />
            </p>
          ) : null}
        </div>

        {result.status === "not-configured" ? (
          <div className="mt-8 rounded-2xl border border-dashed border-line-strong p-6 text-sm text-fg-muted">
            <p className="font-display text-lg font-semibold text-fg">Sin conexión con Google Analytics</p>
            <p className="mt-2">
              Faltan las variables <code className="font-mono text-xs">GA_PROPERTY_ID</code>, <code className="font-mono text-xs">GA_CLIENT_EMAIL</code> y{" "}
              <code className="font-mono text-xs">GA_PRIVATE_KEY</code> en el servidor.
            </p>
          </div>
        ) : null}

        {result.status === "error" ? (
          <p className="mt-8 rounded-xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">{result.message}</p>
        ) : null}

        {result.status === "ok" ? <Report report={result.report} /> : null}
      </main>
    </>
  );
}

function Report({ report }: { report: AudienceReport }) {
  const { totals, previous } = report;
  const mobileShare = report.devices.mobile + report.devices.desktop ? report.devices.mobile / (report.devices.mobile + report.devices.desktop) : 0;
  const topCities = report.cities.slice(0, 3).map((c) => c.city);
  const hasData = totals.views > 0;

  return (
    <div className="mt-6 space-y-5">
      {report.source === "demo" ? (
        <p className="flex items-start gap-2.5 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          <FlaskConical size={16} className="mt-0.5 shrink-0" aria-hidden />
          <span>
            <strong>Datos de ejemplo.</strong> Números inventados para ver la pantalla; los títulos son notas reales. Con Google Analytics conectado se reemplazan por los reales.
          </span>
        </p>
      ) : null}

      <div className="flex rounded-full border border-line p-1 self-start w-fit" role="group" aria-label="Período">
        {AUDIENCE_PERIODS.map((p) => (
          <Link
            key={p}
            href={`/tv/panel/audiencia?periodo=${p}`}
            aria-current={report.days === p ? "true" : undefined}
            className={clsx("rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors", report.days === p ? "bg-sand/15 text-sand" : "text-fg-muted hover:text-fg")}
          >
            {p} días
          </Link>
        ))}
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile hero icon={Users} label="Lectores" term="lectores" value={fmtCompact(totals.users)} delta={<Delta now={totals.users} before={previous?.users} />} />
        <Tile icon={Eye} label="Páginas vistas" term="paginasVistas" value={fmtCompact(totals.views)} delta={<Delta now={totals.views} before={previous?.views} />} />
        <Tile icon={Clock} label="Tiempo de lectura" term="tiempoLectura" value={fmtDuration(totals.secondsPerUser)} delta={<Delta now={totals.secondsPerUser} before={previous?.secondsPerUser} />} />
        <Tile
          icon={Smartphone}
          label="Desde el celular"
          term="lectores"
          value={`${Math.round(mobileShare * 100)} %`}
          delta={<span className="text-xs text-fg-faint">{fmtNum(totals.newUsers)} lectores nuevos</span>}
        />
      </section>

      <section className="card p-4 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="flex items-center gap-1.5 font-display text-lg font-semibold">
            Lectores por día <InfoTip term="lectores" />
          </h2>
          <p className="text-xs text-fg-faint">Hasta ayer</p>
        </div>
        <div className="mt-5">{hasData ? <ReadersTrend data={report.daily} /> : <Empty />}</div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="card overflow-hidden">
          <div className="flex items-baseline justify-between gap-2 p-4 sm:p-6">
            <h2 className="flex items-center gap-1.5 font-display text-lg font-semibold">
              Notas más leídas <InfoTip term="notasLeidas" />
            </h2>
            <p className="text-xs text-fg-faint">Páginas vistas</p>
          </div>
          {report.articles.length > 0 ? (
            <ol className="border-t border-line">
              {report.articles.map((a, i) => (
                <li key={a.path} className="flex items-center gap-3 border-b border-line/60 px-4 py-3 last:border-0 sm:px-6">
                  <span className="w-5 shrink-0 text-right font-mono text-xs tabular-nums text-fg-faint">{i + 1}</span>
                  <Link href={a.path} target="_blank" className="min-w-0 flex-1 truncate text-sm font-semibold hover:text-sand">
                    {a.title}
                  </Link>
                  <span className="shrink-0 text-right text-sm tabular-nums">
                    {fmtNum(a.views)}
                    <span className="ml-2 hidden text-xs text-fg-faint sm:inline">{fmtNum(a.users)} lect.</span>
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <Empty />
          )}
        </section>

        <section className="card space-y-7 p-4 sm:p-6">
          <div>
            <h2 className="flex items-center gap-1.5 font-display text-lg font-semibold">
              De dónde llegan <InfoTip term="canales" />
            </h2>
            <div className="mt-4">
              {report.channels.length > 0 ? (
                <ShareBars rows={report.channels.map((c) => ({ key: c.key, label: CHANNEL_LABEL[c.key], value: c.sessions, detail: `${fmtNum(c.sessions)} visitas` }))} />
              ) : (
                <Empty />
              )}
            </div>
          </div>
          <div>
            <h3 className="text-sm font-semibold">Dispositivo</h3>
            <div className="mt-3">
              <SplitBar
                parts={[
                  { label: "Celular y tablet", value: report.devices.mobile },
                  { label: "Computadora", value: report.devices.desktop },
                ]}
              />
            </div>
          </div>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <section className="card p-4 sm:p-6">
          <h2 className="flex items-center gap-1.5 font-display text-lg font-semibold">
            Ciudades <InfoTip term="ciudades" />
          </h2>
          <div className="mt-4">
            {report.cities.length > 0 ? <ShareBars total={totals.users} rows={report.cities.map((c) => ({ key: c.city, label: c.city, value: c.users, detail: `${fmtNum(c.users)} lect.` }))} /> : <Empty />}
          </div>
        </section>

        {/* Lo que Nico le muestra a un anunciante: el alcance del medio en una tarjeta. */}
        <section className="card flex flex-col border-sand/30 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Radio size={16} className="text-sand" aria-hidden />
            <h2 className="font-display text-lg font-semibold">Alcance para anunciantes</h2>
          </div>
          <p className="mt-1 font-mono text-[0.6rem] uppercase tracking-[0.12em] text-fg-faint">Últimos {report.days} días</p>
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
            {[
              ["Lectores", fmtCompact(totals.users)],
              ["Páginas vistas", fmtCompact(totals.views)],
              ["Desde el celular", `${Math.round(mobileShare * 100)} %`],
              ["Lectura promedio", fmtDuration(totals.secondsPerUser)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-fg-faint">{k}</dt>
                <dd className="mt-1 font-display text-2xl font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          {topCities.length > 0 ? (
            <p className="mt-5 border-t border-line pt-4 text-sm text-fg-muted">
              Lectores sobre todo en <span className="font-semibold text-fg">{topCities.join(", ")}</span>.
            </p>
          ) : null}
          <Link href="/tv/panel/comercial" className="btn btn-ghost mt-auto min-h-10 self-start text-sm max-sm:mt-5 sm:mt-5">
            <Megaphone size={15} aria-hidden />
            Publicidad
          </Link>
        </section>
      </div>

      <p className="text-xs leading-relaxed text-fg-faint">
        Fuente: Google Analytics 4. Los datos del día cierran al día siguiente; se actualizan como mucho una vez por hora. El panel no se mide.
      </p>
    </div>
  );
}

function Empty() {
  return <p className="py-10 text-center text-sm text-fg-faint">Sin datos en el período.</p>;
}
