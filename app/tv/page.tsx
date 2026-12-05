import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
} from "lucide-react";

import { AdSlot } from "@/components/ads/ad-slot";
import { SponsoredCard } from "@/components/ads/sponsored-card";
import { ArticleCard } from "@/components/tv/article-card";
import { TvFooter } from "@/components/tv/tv-footer";
import { TvPublicHeader } from "@/components/tv/tv-public-header";
import { formatCardDate } from "@/lib/editorial/format";
import { adsDemoMode } from "@/lib/ads/flags";
import { getLiveAds } from "@/lib/ads/queries";
import { JsonLd } from "@/components/seo/json-ld";
import { rssAlternate } from "@/lib/seo/feed";
import { tvOrganization, tvWebSite } from "@/lib/seo/structured-data";
import { getCategories, getTvHomeData } from "@/lib/editorial/queries";
import { bylineLabel, type Article } from "@/lib/editorial/types";

const description =
  "Noticias de Cafayate, Cachi, San Carlos, Santa María y todo el Valle Calchaquí: actualidad, deportes, turismo y cultura del NOA.";

export const metadata: Metadata = {
  title: { absolute: "Killa TV – El Canal Oficial del Valle Calchaquí" },
  description,
  alternates: { canonical: "/tv", types: rssAlternate },
  openGraph: {
    type: "website",
    locale: "es_AR",
    url: "/tv",
    title: "Killa TV – El Canal Oficial del Valle Calchaquí",
    description,
    images: [
      {
        url: "/og-tv.png?v=20260917",
        width: 1200,
        height: 630,
        alt: "Killa TV — El Canal Oficial del Valle Calchaquí",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Killa TV – El Canal Oficial del Valle Calchaquí",
    description,
    images: ["/og-tv.png?v=20260917"],
  },
};

/** Se revalida sola cada 5 minutos; el panel además invalida al publicar. */
export const revalidate = 300;

function publicationDate() {
  const formatted = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Argentina/Salta",
  }).format(new Date());

  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function compactPublicationDate() {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "America/Argentina/Salta",
  }).format(new Date());
}

function SecondaryStory({ article }: { article: Article }) {
  return (
    <article className="group border-t border-line first:border-t-0">
      <Link
        href={`/tv/noticias/${article.slug}`}
        className="-mx-2 grid grid-cols-[7rem_minmax(0,1fr)] gap-4 rounded-xl px-2 py-6 transition-[background-color,transform] duration-200 active:scale-[0.985] active:bg-surface/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sand sm:grid-cols-[9rem_minmax(0,1fr)] lg:mx-0 lg:grid-cols-1 lg:px-0 lg:hover:bg-transparent"
      >
        <div className="relative aspect-video overflow-hidden rounded-xl bg-surface">
          {article.featuredImageUrl ? (
            <Image
              src={article.featuredImageUrl}
              alt={article.imageAlt}
              fill
              sizes="(max-width: 640px) 112px, (max-width: 1024px) 144px, 360px"
              className="object-cover"
            />
          ) : null}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs uppercase tracking-[0.1em]">
            <span className="font-semibold text-sand">{article.subsection ?? article.category.name}</span>
            <span className="text-fg-faint">{formatCardDate(article.publishedAt)}</span>
          </div>
          <h3 className="mt-2 font-display text-base font-semibold leading-[1.2] tracking-tight transition-colors group-hover:text-sand sm:text-lg lg:text-xl">
            {article.title}
          </h3>
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-fg-muted sm:text-sm">
            {article.excerpt}
          </p>
          {article.byline ? (
            <p className="mt-2 truncate text-xs leading-snug text-fg-faint">
              {bylineLabel(article.byline)}
            </p>
          ) : null}
        </div>
      </Link>
    </article>
  );
}

export default async function KillaTvPage() {
  const [{ featured, latest }, categories, ads] = await Promise.all([
    getTvHomeData({ latestLimit: 9 }),
    getCategories(),
    getLiveAds(),
  ]);

  const coverStories = latest.items.slice(0, 2);
  const remainingStories = latest.items.slice(2);

  const guide = adsDemoMode() === "guia";
  const { A: adsA, B: adsB, C: adsC } = ads;
  // Se pasan todas las del espacio D: la tarjeta elige las vigentes y rota.
  const sponsored = ads.D;

  return (
    <div className="min-h-screen bg-midnight text-fg">
      <JsonLd data={[tvOrganization(), tvWebSite()]} />
      <TvPublicHeader categories={categories} isHome />

      <main>
        <AdSlot slot="A" banners={adsA} band guide={guide} />

        <section className="shell py-7 sm:py-10">
          <div className="mb-5 flex items-center gap-3 border-b border-line pb-3">
            <span className="size-2 rounded-full bg-sand shadow-[0_0_12px_rgb(var(--sand)/0.55)]" aria-hidden />
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-sand">
              La portada
            </p>
            <span className="ml-auto text-right text-xs text-fg-faint">
              <span className="sm:hidden">{compactPublicationDate()}</span>
              <span className="hidden sm:inline">{publicationDate()}</span>
            </span>
          </div>

          <div className="grid gap-8 lg:grid-cols-[minmax(0,1.7fr)_minmax(18rem,0.7fr)] lg:gap-10">
            {featured ? (
              <article className="min-w-0">
                <Link
                  href={`/tv/noticias/${featured.slug}`}
                  className="group block overflow-hidden rounded-2xl border border-line bg-surface/45 shadow-sm transition-[border-color,box-shadow,transform] duration-300 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sand sm:hover:border-line-strong sm:hover:shadow-[0_24px_60px_-36px_rgb(var(--sand)/0.45)]"
                >
                  <div className="relative aspect-[16/9] overflow-hidden bg-surface">
                    {featured.featuredImageUrl ? (
                      <Image
                        src={featured.featuredImageUrl}
                        alt={featured.imageAlt}
                        fill
                        sizes="(max-width: 1024px) 100vw, 820px"
                        className="object-cover"
                        priority
                      />
                    ) : null}
                  </div>

                  <div className="p-5 sm:p-6">
                    <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.11em]">
                      <span className="font-bold text-sand">{featured.subsection ?? featured.category.name}</span>
                      <span className="text-line-strong" aria-hidden>•</span>
                      <span className="inline-flex items-center gap-1.5 text-fg-faint">
                        <CalendarDays size={13} aria-hidden />
                        {formatCardDate(featured.publishedAt)}
                      </span>
                    </div>
                    <h2 className="mt-3 max-w-4xl font-display text-[clamp(1.68rem,6.7vw,3.5rem)] font-bold leading-[1.06] tracking-[-0.04em] transition-colors group-hover:text-sand">
                      {featured.title}
                    </h2>
                    <p className="mt-3 line-clamp-2 max-w-3xl text-base leading-relaxed text-fg-muted sm:mt-4 sm:line-clamp-3 sm:text-lg lg:line-clamp-none">
                      {featured.excerpt}
                    </p>
                    {featured.byline ? (
                      <p className="mt-4 text-sm leading-snug text-fg-faint">
                        {bylineLabel(featured.byline)}
                      </p>
                    ) : null}
                    <span className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full border border-sand/35 bg-sand/[0.08] px-4 font-display text-sm font-semibold text-sand transition-colors group-hover:bg-sand/[0.14] sm:mt-5">
                      Leer la noticia
                      <ArrowRight size={16} aria-hidden />
                    </span>
                  </div>
                </Link>
              </article>
            ) : (
              <div className="grid min-h-80 place-items-center rounded-2xl border border-dashed border-line-strong bg-surface/40 p-8 text-center text-base text-fg-muted">
                La primera noticia publicada desde el panel aparecerá como portada.
              </div>
            )}

            <aside aria-labelledby="latest-cover-title">
              <div className="flex items-center justify-between border-b-2 border-sand pb-3">
                <h2 id="latest-cover-title" className="font-display text-xl font-bold tracking-tight">
                  Más noticias
                </h2>
                <span className="font-mono text-[0.65rem] uppercase tracking-[0.08em] text-fg-faint">
                  Por importancia
                </span>
              </div>
              <div className="pt-3 sm:pt-4">
                {coverStories.map((article) => (
                  <SecondaryStory key={article.id} article={article} />
                ))}
                {coverStories.length === 0 ? (
                  <p className="py-6 text-sm text-fg-muted">
                    Las próximas publicaciones aparecerán acá en orden cronológico.
                  </p>
                ) : null}
              </div>
              {adsB.length > 0 ? (
                <div className="mt-4 border-t border-line pt-6">
                  <AdSlot slot="B" banners={adsB} align="center" guide={guide} />
                </div>
              ) : null}
            </aside>
          </div>
        </section>

        {/*
          Computadora: C es una franja entre la portada y "Más publicaciones".
          Celular: B ya cae debajo de la portada, y C pegado a B serían dos avisos
          seguidos; por eso en celular C entra en la grilla, después de la 3.ª tarjeta.
        */}
        <div className="hidden md:block">
          <AdSlot slot="C" banners={adsC} only="desktop" band guide={guide} />
        </div>

        {remainingStories.length > 0 ? (
          <section className="shell border-t border-line py-10 sm:py-14">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.15em] text-sand">
                  Actualidad regional
                </p>
                <h2 className="mt-2 font-display text-[clamp(1.8rem,5vw,2.8rem)] font-bold tracking-tight">
                  Más publicaciones
                </h2>
              </div>
              <span className="hidden text-sm text-fg-faint sm:block">
                {latest.total} noticias publicadas
              </span>
            </div>
            <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {remainingStories.map((article) => (
                <ArticleCard key={article.id} article={article} />
              )).flatMap((card, i) =>
                // La nota patrocinada entra como segunda tarjeta de la grilla.
                i === 1 && sponsored.length > 0
                  ? [card, <SponsoredCard key="sponsored" banners={sponsored} />]
                  : i === 2 && adsC.length > 0
                    ? [
                        card,
                        <div key="ad-c-mobile" className="col-span-full py-2 md:hidden">
                          <AdSlot slot="C" banners={adsC} only="mobile" guide={guide} />
                        </div>,
                      ]
                    : [card],
              )}
            </div>
            {latest.total > latest.items.length ? (
              <div className="mt-8 flex justify-center">
                <Link href="/tv/ultimas" className="btn btn-ghost">
                  Ver todas las noticias
                  <ArrowRight size={16} aria-hidden />
                </Link>
              </div>
            ) : null}
          </section>
        ) : null}

      </main>
      <TvFooter />
    </div>
  );
}
