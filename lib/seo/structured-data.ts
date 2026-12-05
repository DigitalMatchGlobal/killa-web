import type { Article } from "@/lib/editorial/types";
import { publicSiteUrl } from "@/lib/public-url";
import { site } from "@/lib/site";

/**
 * Datos estructurados (JSON-LD, schema.org) para que Google y los asistentes
 * de IA entiendan qué es cada página: quién publica, qué es una noticia, de
 * cuándo es y quién la firma. Es lo que habilita que una nota aparezca como
 * noticia con foto en Google (Discover, "Noticias principales").
 *
 * Validar con https://search.google.com/test/rich-results después de desplegar.
 * Todo lo que va acá tiene que ser cierto y visible en la página.
 */

export const YOUTUBE_CHANNEL = "https://www.youtube.com/@killatvok";

type Json = Record<string, unknown>;

const origin = () => publicSiteUrl();
const killaId = () => `${origin()}/#organization`;
const tvId = () => `${origin()}/tv#organization`;
const abs = (path: string) => (path.startsWith("http") ? path : `${origin()}${path}`);

/** Killa Internet & TV, la empresa. Va en la portada institucional. */
export function killaOrganization(): Json {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": killaId(),
    name: site.legalName,
    alternateName: "Killa",
    url: `${origin()}/`,
    logo: { "@type": "ImageObject", url: abs("/brand/killa-official.png"), width: 1600, height: 533 },
    email: site.email,
    telephone: "+54 3868 45-4000",
    areaServed: ["Salta", "Jujuy", "Tucumán", "Catamarca"],
  };
}

/** Killa TV, el medio. Es el `publisher` de cada nota. */
export function tvOrganization(): Json {
  return {
    "@context": "https://schema.org",
    "@type": "NewsMediaOrganization",
    "@id": tvId(),
    name: "Killa TV",
    alternateName: "El Canal Oficial del Valle Calchaquí",
    url: `${origin()}/tv`,
    logo: { "@type": "ImageObject", url: abs("/brand/killatv-symbol.png"), width: 421, height: 436 },
    sameAs: [YOUTUBE_CHANNEL],
    parentOrganization: { "@id": killaId() },
  };
}

export function tvWebSite(): Json {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${origin()}/tv#website`,
    name: "Killa TV",
    url: `${origin()}/tv`,
    inLanguage: "es-AR",
    publisher: { "@id": tvId() },
  };
}

/**
 * La firma puede ser una persona ("María Pérez") o la redacción ("Redacción
 * Killa TV"). Sin firma, el autor es el medio.
 */
function authorOf(byline: string | null): Json {
  if (!byline) return { "@type": "NewsMediaOrganization", "@id": tvId(), name: "Killa TV" };
  const isNewsroom = /redacci[oó]n|killa/i.test(byline);
  return { "@type": isNewsroom ? "Organization" : "Person", name: byline };
}

export function newsArticle(article: Article, byline: string | null): Json {
  const url = `${origin()}/tv/noticias/${article.slug}`;
  const images = article.featuredImageUrl ? [abs(article.featuredImageUrl)] : [abs("/og-tv.png")];
  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    "@id": `${url}#article`,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    headline: article.title.length > 110 ? `${article.title.slice(0, 107).trimEnd()}…` : article.title,
    description: article.excerpt || undefined,
    image: images,
    datePublished: article.publishedAt ?? article.createdAt,
    dateModified: article.updatedAt,
    author: [authorOf(byline)],
    publisher: { "@id": tvId() },
    articleSection: article.subsection ? [article.category.name, article.subsection] : article.category.name,
    inLanguage: "es-AR",
    isAccessibleForFree: true,
  };
}

export function breadcrumbs(items: { name: string; path: string }[]): Json {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: abs(item.path),
    })),
  };
}

/**
 * Serializa para un `<script type="application/ld+json">`. Se escapa `<` para
 * que un título con "</script>" no pueda cortar la etiqueta (recomendación de
 * la guía de Next).
 */
export function serializeJsonLd(data: Json | Json[]): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
