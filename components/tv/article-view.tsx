import Image from "next/image";
import { CalendarDays, PenLine } from "lucide-react";

import { AdSlot } from "@/components/ads/ad-slot";
import type { AdBanner } from "@/lib/ads/types";
import { formatArticleDate } from "@/lib/editorial/format";
import { bylineLabel, type Article } from "@/lib/editorial/types";
import { shareUrl } from "@/lib/analytics";
import { site } from "@/lib/site";
import { MarkdownContent } from "./markdown-content";
import { CopyLinkButton } from "./share-actions";
import { FacebookIcon, LinkedInIcon, WhatsAppIcon, XIcon } from "./share-icons";
import { sharePillClass } from "./share-pill";

/**
 * Cuerpo de una nota. Lo comparten la página pública y la vista previa del
 * panel, así que **lo que el editor previsualiza es literalmente lo que se va
 * a publicar**, no una maqueta parecida.
 *
 * El texto del cuerpo se renderiza como nodos de React (`{parrafo}`), que React
 * escapa siempre. No hay `dangerouslySetInnerHTML` en ningún lado: no hay
 * superficie de XSS que dependa de que un sanitizador esté bien configurado.
 */
export function ArticleView({
  article,
  isPreview = false,
  towerAds = [],
  inArticleAds = [],
  adsGuide = false,
}: {
  article: Article;
  isPreview?: boolean;
  /** Espacio E (torre). La vista previa del panel nunca muestra publicidad. */
  towerAds?: AdBanner[];
  /** Espacio F, entre los párrafos. */
  inArticleAds?: AdBanner[];
  adsGuide?: boolean;
}) {
  const showTower = !isPreview && towerAds.length > 0;
  const showInArticle = !isPreview && inArticleAds.length > 0;
  const canonicalPath = `/tv/noticias/${article.slug}`;
  const canonicalUrl = `${site.url}${canonicalPath}`;
  const share = (source: Parameters<typeof shareUrl>[1]) => encodeURIComponent(shareUrl(canonicalUrl, source));
  const publishedLabel = formatArticleDate(article.publishedAt);
  // `null` cuando la nota no lleva firma: no se renderiza el "Por", ni el
  // separador, ni se reserva altura. El espaciado queda igual que antes.
  const byline = bylineLabel(article.byline);

  /**
   * WhatsApp, Facebook y LinkedIn arman la tarjeta con las etiquetas OG de la
   * nota, así que se les manda **sólo la URL**: si además se les pasa el
   * título, el destinatario ve el titular dos veces —una en el texto y otra en
   * la previsualización—. X es la excepción: ahí el texto sí es el cuerpo del
   * posteo y la tarjeta va aparte.
   */
  const redes = [
    {
      nombre: "WhatsApp",
      href: `https://wa.me/?text=${share("whatsapp")}`,
      Icono: WhatsAppIcon,
      tinte:
        "border-emerald-400/45 bg-emerald-400/10 text-fg hover:border-emerald-400/70 hover:bg-emerald-400/15",
    },
    {
      nombre: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${share("facebook")}`,
      Icono: FacebookIcon,
      tinte: "hover:border-blue-400/60 hover:text-blue-300",
    },
    {
      nombre: "X",
      href: `https://x.com/intent/post?text=${encodeURIComponent(article.title)}&url=${share("x")}`,
      Icono: XIcon,
      tinte: "hover:border-fg/50 hover:text-fg",
    },
    {
      nombre: "LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${share("linkedin")}`,
      Icono: LinkedInIcon,
      tinte: "hover:border-sky-400/60 hover:text-sky-300",
    },
  ] as const;

  return (
    <article className="shell py-10 sm:py-16">
      <div className="mx-auto max-w-4xl">
        <p className="inline-flex rounded-full border border-sand/25 bg-sand/[0.06] px-3 py-1.5 font-mono text-[0.62rem] uppercase tracking-[0.14em] text-sand">
          {article.category.name}
        </p>
        <h1 className="display mt-5 break-words text-[clamp(2.2rem,8vw,4.7rem)]">{article.title}</h1>
        {article.excerpt ? (
          <p className="mt-5 max-w-2xl break-words text-lg text-fg-muted">{article.excerpt}</p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center gap-4 font-mono text-xs text-fg-faint">
          {byline ? (
            <span className="inline-flex items-center gap-2 font-sans text-sm text-fg-muted">
              <PenLine size={14} aria-hidden />
              {byline}
            </span>
          ) : null}
          {publishedLabel ? (
            <time dateTime={article.publishedAt ?? undefined} className="inline-flex items-center gap-2">
              <CalendarDays size={14} aria-hidden />
              {publishedLabel}
            </time>
          ) : (
            <span className="inline-flex items-center gap-2 text-sand">
              <CalendarDays size={14} aria-hidden />
              Sin publicar
            </span>
          )}
        </div>

        {article.featuredImageUrl ? (
          <div className="relative mt-8 aspect-video overflow-hidden rounded-[1.4rem] border border-line bg-surface sm:mt-10">
            <Image
              src={article.featuredImageUrl}
              alt={article.imageAlt}
              fill
              sizes="(max-width: 900px) 100vw, 900px"
              className="object-cover"
              priority
            />
          </div>
        ) : (
          <div className="mt-8 grid aspect-video place-items-center rounded-[1.4rem] border border-dashed border-line-strong bg-surface/50 px-6 text-center text-sm text-fg-faint sm:mt-10">
            Esta nota todavía no tiene imagen destacada. Es obligatoria para publicar.
          </div>
        )}

        {/*
          Las columnas van con `minmax(0, …)` y los hijos con `min-w-0`: sin eso
          el piso de una pista de grilla es el ancho *mínimo de contenido* de lo
          que hay adentro. En mobile las dos columnas colapsan en una sola, y la
          fila de "Compartir nota" —cuatro píldoras que no se achican— estiraba
          esa única pista a ~455 px. El cuerpo de la nota se maquetaba a ese
          ancho y quedaba cortado contra el margen derecho, sin scroll para
          recuperarlo porque `body` tiene `overflow-x: hidden`.
          `npm run test:desbordes` vigila que no vuelva a pasar.
        */}
        <div
          className={
            showTower
              ? "mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]"
              : "mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_auto]"
          }
        >
          <div className="min-w-0 max-w-[68ch]">
            <MarkdownContent
              body={article.body}
              adBreak={
                showInArticle
                  ? (index) => (
                      <AdSlot
                        slot="F"
                        banners={inArticleAds}
                        page="article"
                        align="center"
                        // El segundo hueco arranca en otro aviso que el primero.
                        offset={index - 1}
                        guide={adsGuide}
                        className="my-10"
                      />
                    )
                  : undefined
              }
            />
            {showTower ? (
              // Celular: la torre baja como 300×250 al final del cuerpo, antes de compartir.
              // `lg:hidden` es imprescindible: con `only` el AdSlot no esconde nada por su
              // cuenta, y sin esto en computadora la torre salía dos veces (al costado y acá).
              <AdSlot
                slot="E"
                banners={towerAds}
                only="mobile"
                page="article"
                breakpoint="lg"
                guide={adsGuide}
                className="mt-10 border-t border-line pt-8 lg:hidden"
              />
            ) : null}
          </div>

          {isPreview ? null : (
            // Con torre, el aside se estira al alto del cuerpo (sin `self-start`)
            // y lo que queda fijo es sólo la torre, debajo de "Compartir": torre +
            // compartir juntos miden ~950 px y no entran en una pantalla de notebook.
            <aside
              className={showTower ? "min-w-0" : "min-w-0 lg:sticky lg:top-6 lg:self-start"}
            >
              <p className="font-mono text-[0.62rem] uppercase tracking-[0.14em] text-fg-faint">
                Compartir nota
              </p>
              <div className="mt-3 flex flex-wrap gap-2 lg:flex-nowrap lg:flex-col">
                {redes.map(({ nombre, href, Icono, tinte }) => (
                  <a
                    key={nombre}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Compartir en ${nombre}`}
                    data-ga-event="share"
                    data-ga-method={nombre}
                    data-ga-item={article.slug}
                    className={`${sharePillClass} ${tinte}`}
                  >
                    <Icono />
                    {nombre}
                  </a>
                ))}
                <CopyLinkButton url={canonicalUrl} gaItem={article.slug} />
              </div>
              {showTower ? (
                <div className="mt-10 hidden lg:sticky lg:top-[8.25rem] lg:block">
                  <AdSlot
                    slot="E"
                    banners={towerAds}
                    only="desktop"
                    page="article"
                    breakpoint="lg"
                    guide={adsGuide}
                  />
                </div>
              ) : null}
            </aside>
          )}
        </div>
      </div>
    </article>
  );
}
