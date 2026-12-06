import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ArticleCard } from "@/components/tv/article-card";
import { adsDemoMode } from "@/lib/ads/flags";
import { getLiveAds } from "@/lib/ads/queries";
import { ArticleView } from "@/components/tv/article-view";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbs, newsArticle } from "@/lib/seo/structured-data";
import { rssAlternate } from "@/lib/seo/feed";
import { bylineLabel } from "@/lib/editorial/types";
import { TvFooter } from "@/components/tv/tv-footer";
import { TvPublicHeader } from "@/components/tv/tv-public-header";
import { getArticleBySlug, getCategories, getLatestArticles, getPublishedSlugs } from "@/lib/editorial/queries";

/**
 * Nota pública. Sale de la base con la clave anónima, así que la RLS garantiza
 * que un borrador o una nota archivada devuelvan 404 incluso si alguien
 * adivina el slug.
 *
 * Se revalida cada 5 minutos y las Server Actions del panel llaman a
 * `revalidatePath` al publicar, editar o archivar: la nota aparece o
 * desaparece del sitio sin esperar el próximo build.
 */
export const revalidate = 300;

/**
 * Sólo las más recientes se generan al desplegar (`getPublishedSlugs` viene de
 * la más nueva a la más vieja). Con cientos de notas, generarlas todas haría
 * lento cada deploy; el resto se genera la primera vez que alguien la pide y
 * después se sirve desde caché igual que las demás.
 */
const PRERENDERED_ARTICLES = 50;

export async function generateStaticParams() {
  const slugs = await getPublishedSlugs();
  return slugs.slice(0, PRERENDERED_ARTICLES).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) return {};

  const canonical = `/tv/noticias/${article.slug}`;
  // La foto pasa por /og, que la achica a un peso que WhatsApp acepta (ver la
  // ruta). `v` cambia al editar la nota, así el CDN no sirve una versión vieja.
  const version = Date.parse(article.updatedAt) || 0;
  const images = article.featuredImageUrl
    ? [{ url: `${canonical}/og?v=${version}`, alt: article.imageAlt }]
    : [{ url: "/og-tv.png?v=20260917", alt: "Killa TV — El Canal Oficial del Valle Calchaquí" }];

  return {
    title: article.title,
    description: article.excerpt,
    alternates: { canonical, types: rssAlternate },
    openGraph: {
      type: "article",
      url: canonical,
      title: article.title,
      description: article.excerpt,
      publishedTime: article.publishedAt ?? undefined,
      modifiedTime: article.updatedAt,
      section: article.category.name,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: article.excerpt,
      images: images.map((image) => image.url),
    },
  };
}

export default async function TvNewsDetail({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) notFound();
  const [related, categories, ads] = await Promise.all([
    getLatestArticles({ pageSize: 3, excludeId: article.id }),
    getCategories(),
    getLiveAds(),
  ]);

  return (
    <div className="min-h-screen bg-midnight text-fg">
      <JsonLd
        data={[
          newsArticle(article, bylineLabel(article.byline)),
          breadcrumbs([
            { name: "Killa TV", path: "/tv" },
            { name: article.category.name, path: `/tv/categoria/${article.category.slug}` },
            { name: article.title, path: `/tv/noticias/${article.slug}` },
          ]),
        ]}
      />
      <TvPublicHeader categories={categories} activeCategory={article.category.slug} />

      <main>
        <ArticleView article={article} towerAds={ads.E} inArticleAds={ads.F} adsGuide={adsDemoMode() === "guia"} />
        {related.items.length > 0 ? (
          <section className="border-t border-line bg-night/35">
            <div className="shell py-10 sm:py-14">
              <div className="flex items-end justify-between gap-4 border-b border-line pb-4">
                <div>
                  <p className="font-mono text-xs uppercase tracking-[0.15em] text-sand">Seguir leyendo</p>
                  <h2 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">Otras noticias</h2>
                </div>
                <Link href="/tv" className="text-sm font-semibold text-fg-muted hover:text-sand">Ver portada</Link>
              </div>
              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {related.items.map((item) => <ArticleCard key={item.id} article={item} />)}
              </div>
            </div>
          </section>
        ) : null}
      </main>
      <TvFooter />
    </div>
  );
}
