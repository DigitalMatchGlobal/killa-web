import Link from "next/link";
import { ArrowUpRight, Play } from "lucide-react";

import { AdsDemoPanel } from "@/components/ads/ads-demo-panel";
import { AnalyticsNotice } from "@/components/analytics/analytics-notice";
import { adsDemoMode } from "@/lib/ads/flags";
import { ScrollToTop } from "@/components/layout/scroll-to-top";
import { PoweredBy } from "@/components/brand/powered-by";
import { TvLogo } from "@/components/tv/tv-logo";
import { TV_SECTIONS } from "@/lib/editorial/sections";

const youtubeLive = "https://www.youtube.com/@killatvok/streams";

export function TvFooter() {
  return (
    <>
      {adsDemoMode() !== "off" ? <AdsDemoPanel /> : null}
      <footer className="border-t border-line bg-night/55">
        <div className="shell py-10 sm:py-12">
          <div className="grid gap-9 sm:grid-cols-[minmax(0,1.35fr)_minmax(10rem,0.65fr)] lg:grid-cols-[minmax(0,1.5fr)_repeat(2,minmax(10rem,0.55fr))]">
            <div>
              <Link href="/tv" aria-label="Portada de Killa TV" className="inline-flex">
                <TvLogo />
              </Link>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-fg-muted">
                <span className="font-semibold text-fg">El Canal Oficial del Valle Calchaquí.</span>{" "}
                Noticias, deporte y turismo del Valle Calchaquí y todo el NOA.
              </p>
            </div>

            <div>
              <p className="font-mono text-[0.68rem] uppercase tracking-[0.16em] text-sand">
                Explorar
              </p>
              <nav className="mt-4 grid gap-2.5 text-sm text-fg-muted" aria-label="Secciones del portal">
                <Link href="/tv" className="transition-colors hover:text-sand">Portada</Link>
                {TV_SECTIONS.map((section) => (
                  <Link key={section.slug} href={`/tv/categoria/${section.slug}`} className="transition-colors hover:text-sand">{section.name}</Link>
                ))}
              </nav>
            </div>

            <div className="sm:col-start-2 lg:col-start-auto">
              <p className="font-mono text-[0.68rem] uppercase tracking-[0.16em] text-sand">
                La red Killa
              </p>
              <div className="mt-4 grid gap-3 text-sm text-fg-muted">
                <a
                  href={youtubeLive}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 transition-colors hover:text-red-400"
                >
                  <Play size={13} fill="currentColor" aria-hidden />
                  Señal en vivo
                </a>
                <Link href="/" className="inline-flex items-center gap-1.5 transition-colors hover:text-sand">
                  Killa Internet
                  <ArrowUpRight size={13} aria-hidden />
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-4 border-t border-line pt-5 text-xs text-fg-faint sm:flex-row sm:items-center sm:justify-between">
            <div className="grid gap-1.5">
              <p>© 2026 Killa TV · Norte argentino</p>
              <AnalyticsNotice className="text-fg-faint/70" />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <PoweredBy accent="sand" compact />
              {/* <a> y no <Link>: recarga la página, así el panel nunca queda con
                  Google Analytics cargado (ver components/analytics). */}
              <a
                href="/tv/panel"
                className="text-[0.62rem] uppercase tracking-[0.12em] text-fg-faint/45 transition-colors hover:text-fg-muted"
                rel="nofollow"
              >
                Administración
              </a>
            </div>
          </div>
        </div>
      </footer>
      <ScrollToTop />
    </>
  );
}
